// The void deck stage: a far picture that slides slowly and a near one that moves with the squad.
const LEVEL=(()=>{
const {Buf,rnd,mix,col}=typeof PX!=='undefined'?PX:require('./pix.js'),C=typeof CAST!=='undefined'?CAST:require('./cast.js'),Z=typeof SCENES!=='undefined'?SCENES:require('./scenes.js'),SM=typeof SIM!=='undefined'?SIM:require('./sim.js');
const{R}=C,H=185,FAR=.4,LEN=SM.LEN;
const far=()=>{const w=Math.ceil(400+(LEN-400)*FAR),b=new Buf(w,H),n=rnd(17);b.grad(0,0,w,122,['#58b8ea','#7fd0f0','#a8e2f4','#d8f4f4','#f4fbee']);
 for(let i=0;i<9;i++)Z.cloud(b,40+i*132+(i%3)*22,22+(i*37%34),.8+(i%3)*.22,['#8cc8e4','#c4e6f2','#ecf8fb','#ffffff']);
 const P=[['#f4d9b8','#e29a78'],['#cfe6d4','#6fae9a'],['#f6cfc4','#d87a78'],['#dcd4ee','#8f84bc'],['#f8ead2','#e0b050']];
 for(let i=0;i<17;i++){const[a,c]=P[i%5];Z.flats(b,i*70-10,36+(i*29%40),46+(i*17%20),100,a,c,'#8fb4c4',0,i+3)}
 for(let i=0;i<26;i++)Z.tree(b,i*46+n()*16,130,18+n()*8,['#1f5a34','#2f7d3c','#58a848','#a6d85c'],i+1);
 b.rect(0,120,w,20,'#79c050').rect(0,120,w,2,'#b8e070');for(let i=0;i<w/8;i++)b.rect(i*8+(i*13%5),123+(i*7%11),2,1,'#4f9a3c');return b};
const near=()=>{const b=new Buf(LEN,H),n=rnd(9);
 // ground: void deck floors, then path and grass in the garden, then the hawker centre's tiles
 const floor=(x,w,q)=>{b.rect(x,134,w,51,q[0]);b.rect(x,134,w,3,q[1]);for(let i=0;i<w*1.2;i++)b.p(x+n()*w,138+n()*47,q[2+(i%4)]);for(let j=0;j<3;j++)b.rect(x,146+j*14,w,1,q[6]);for(let i=0;i<w/38;i++)b.line(x+i*38+14,136,x+i*38,184,q[6])};
 const deckQ=['#c9b8a4','#efe2cc','#a8937e','#e6d8c2','#8e7a6a','#d98a70','#ae9a86'];
 floor(0,600,deckQ);floor(1050,560,['#bcb6b0','#e8e4dc','#9c948c','#d8d2ca','#847c78','#7ab0a8','#a29a94']);floor(1610,LEN-1610,['#d8a888','#f4d2b4','#c08a6c','#ecc4a4','#a87458','#f6e2c8','#b98868']);
 b.rect(600,134,450,51,'#6cb04a').rect(600,134,450,3,'#b8e070');for(let i=0;i<900;i++)b.rect(600+n()*450,138+n()*46,1,2,['#4f9a3c','#8fd05c','#3f8434'][i%3]);b.rect(600,150,450,24,'#d8ccba').rect(600,150,450,2,'#f2e8d8').rect(600,173,450,2,'#a89884');for(let i=0;i<17;i++)b.rect(600+i*27,152,1,21,'#b8aa98');
 // block above, with windows, corridors and washing
 const block=(x0,x1,no,band)=>{b.rect(x0,0,x1-x0,44,'#f8ead2').rect(x0,0,x1-x0,4,'#d9bf9c').rect(x0,30,x1-x0,14,band[1]).rect(x0,30,x1-x0,2,band[2]).rect(x0,42,x1-x0,4,band[0]);
  for(let x=x0+8,i=0;x<x1-36;x+=52,i++){b.rect(x,5,34,20,'#4d6a80').rect(x+1,6,15,18,'#8fc8dc').rect(x+18,6,15,18,'#7ab4cc');b.poly([[x+2,23],[x+12,6],[x+15,6],[x+5,23]],'#c4ecf4');b.rect(x+16,5,2,20,'#f8ead2').rect(x-2,24,38,2,'#c9a988');if(i%3===1)b.rect(x+4,6,8,18,'#f2b0b8').rect(x+22,6,8,18,'#f2b0b8')}
  for(let x=x0+24,i=0;x<x1-60;x+=104,i++){b.line(x,25,x+44,31,'#a07a50').line(x,26,x+44,32,'#6b4a30');['#2f6fe0','#ffffff','#ee4c30','#ffce2e','#2fae9f'].forEach((_,k)=>{const c=['#2f6fe0','#ffffff','#ee4c30','#ffce2e','#2fae9f','#8f5cd0'][(k+i*2)%6],u=x+4+k*8,v=27+k;b.rect(u,v,7,k%2?9:11,c).rect(u-1,v,9,3,c).rect(u+5,v+3,2,k%2?6:8,mix(col(c),col('#4a2f60'),.3))})}
  b.rect(x0,46,x1-x0,5,'#b9a48c').rect(x0,51,x1-x0,3,'#7d6b62');
  for(let x=x0+14,i=0;x<x1-24;x+=122,i++){b.poly([[x,134],[x+24,134],[x-16,185],[x-54,185]],mix(col(b.g(x+30,140)),col('#4a3040'),.25));b.slab(x,50,24,92,['#a8937e','#d2bfa4','#eddcc0','#fff6e2']);b.rect(x,112,24,28,band[3]).rect(x,112,24,2,band[4]).rect(x+19,112,5,28,band[5]);b.rect(x,140,24,2,'#6b5a50');if(i%2)Z.word(b,no,x+(24-no.length*6)/2+1,74,'#cc2a20','#fff6e2');else{b.rect(x+4,66,16,24,'#ffffff').rect(x+5,67,14,3,'#ee4c30');for(let j=0;j<5;j++)b.rect(x+6,73+j*3,11-(j*3%5),1,'#8b90a8')}}
  b.rect(x1-4,0,4,134,'#b9a48c').rect(x0,0,3,134,'#fff6e2')};
 block(0,600,'88',['#9c3f38','#e8765a','#ffb08c','#2f8f8a','#7fd9c2','#1c6a6a']);block(1050,1610,'89',['#28566a','#4c9ab0','#a4dce4','#c9762a','#ffc070','#94501a']);
 const chess=(x)=>{b.rect(x-4,146,8,18,'#8e7a6a').rect(x-7,162,14,3,'#6b5a50');b.ell(x,146,25,5,'#7d6b62');b.ell(x,144.5,25,4.5,'#e6d8c2');b.rect(x-8,142,16,4,'#5a4a58');for(let i=0;i<8;i++)b.rect(x-8+i*2,142+(i%2)*2,2,2,'#fff6df');for(const d of[-33,33]){b.rect(x+d-3,156,6,8,'#8e7a6a');b.ell(x+d,155,8,2.8,'#c9b8a4')}};
 // letterboxes, two sets
 const boxes=x=>{b.slab(x,120,58,44,['#3d4356','#747f98','#a5b0c4','#dfe6f0']);for(let j=0;j<4;j++)for(let i=0;i<6;i++){const X=x+3+i*8.7,Y=123+j*8.6;b.rect(X,Y,7,7,'#c4ccdc').rect(X,Y+6,7,1,'#5d667e').rect(X+1,Y+2,5,1,'#4a5268')}b.rect(x+2,159,54,5,'#4a5268')};
 boxes(96);chess(237);boxes(1200);chess(1113);
 // mama shop
 b.rect(408,84,76,80,'#a3342a');b.rect(412,96,68,32,'#4a1d24');b.rect(404,78,96,15,'#ffce2e').rect(404,78,96,2,'#fff0a0').rect(404,91,96,2,'#c98a10');b.text('MAMA SHOP',425,82,'#94181a');for(let i=0;i<12;i++)b.rect(404+i*8,93,8,6,i%2?'#ffffff':'#ee4c30').rect(405+i*8,99,6,2,i%2?'#dde2ee':'#cc2a20');
 for(let j=0;j<2;j++)for(let i=0;i<9;i++)b.rect(415+i*7,103+j*11,5,8,['#f2b81e','#2fae9f','#ee4c30','#ffffff','#8f5cd0','#59b34c'][(i*5+j*3)%6]).rect(415+i*7,105+j*11,5,2,'#fff6df');
 b.slab(404,124,84,40,['#8a3a2a','#c4572f','#ee7a48','#ffb08c']);b.rect(410,134,30,16,'#fff6df');b.text('KOPI',413,139,'#94181a');b.ball(466,119,5,5,R.green).ball(476,119,5,5,R.orange).ball(456,120,4,4,R.yellow);b.slab(486,136,24,28,['#2b4a80','#3f78c4','#7ab0ec','#d0e8ff']);b.rect(488,138,18,3,'#ffffff');b.text('ICE',490,146,'#ffffff');
 // bicycles
 const bike=(x,c)=>{for(const u of[0,19]){for(let a=0;a<30;a++){const t=a/30*6.283;b.p(x+u+Math.cos(t)*6,157+Math.sin(t)*6,'#2b3040')}b.p(x+u,157,'#a5b0c4')}b.line(x,157,x+7,148,c).line(x+7,148,x+16,148,c).line(x+16,148,x+19,157,c).line(x+7,148,x+10,157,c).line(x+10,157,x+16,148,c).line(x+16,148,x+15,143,'#2b3040').line(x+13,143,x+18,143,'#2b3040');b.rect(x+4,145,6,2,'#2b3040')};bike(300,'#ee4c30');bike(332,'#2fae9f');bike(1400,'#8f5cd0');
 // covered linkway and playground in the garden
 b.poly([[634,106],[646,97],[784,97],[796,106]],'#cc2a20');b.poly([[634,106],[646,97],[784,97],[780,100],[650,100]],'#ff8a5c');b.rect(634,106,162,4,'#94181a');for(const x of[646,692,738,782])b.rect(x,110,4,54,'#dfe6f0').rect(x+3,110,1,54,'#8b90a8').rect(x-2,161,8,3,'#8b90a8');b.rect(660,150,60,3,'#c98a10').rect(662,153,3,11,'#7a5020').rect(714,153,3,11,'#7a5020');
 b.rect(852,118,4,46,'#e8372a').rect(908,118,4,46,'#e8372a').rect(880,118,3,46,'#c4271b');b.rect(850,118,64,5,'#ffce2e').rect(850,123,64,2,'#c98a10');b.poly([[846,96],[882,76],[918,96]],'#2f6fe0');b.poly([[846,96],[882,76],[884,78],[852,96]],'#7ab0ec');b.rect(853,96,3,22,'#ffce2e').rect(908,96,3,22,'#ffce2e');b.poly([[912,120],[944,160],[952,164],[936,164],[906,126]],'#2fae9f');b.line(912,120,944,160,'#8fe0d0');for(let i=0;i<5;i++)b.rect(836,122+i*9,16,2,'#ff8a5c');b.line(836,164,850,118,'#cc2a20');
 b.rect(934,146,3,18,'#7a5020').rect(972,146,3,18,'#7a5020').rect(930,142,50,4,'#c98a10').rect(930,142,50,1,'#ffd070').rect(932,132,46,3,'#c98a10');
 b.cap(1010,164,1010,120,2,2,R.steel);b.slab(998,104,26,18,R.green);b.text('88',1001,109,'#ffffff');b.text('89',1012,109,'#ffffff');
 // block 89: TV corner, lift
 b.slab(1330,142,60,22,['#6b3f1c','#94602c','#c4894a','#e8b878']);b.rect(1334,130,52,12,'#7a4a24');b.slab(1300,62,44,28,R.gun);b.rect(1303,65,38,21,'#7ad0f0');b.poly([[1303,86],[1316,65],[1322,65],[1309,86]],'#c4f0ff');b.rect(1320,54,3,8,'#4a5268');
 b.slab(1450,112,70,52,R.steel);b.rect(1456,120,28,44,'#8b95ac').rect(1469,120,2,44,'#4a5268').rect(1486,120,28,44,'#8b95ac').rect(1499,120,2,44,'#4a5268');b.text('LOCKER',1468,113,'#1d1220');b.rect(1482,134,3,7,'#ffce2e');
 // hawker centre
 b.rect(1610,0,LEN-1610,16,'#7a3a2a').rect(1610,16,LEN-1610,6,'#b86a44').rect(1610,22,LEN-1610,2,'#5a2a20');for(let i=0;i<13;i++){b.rect(1624+i*50,24,2,10,'#5a4a58');const f=1625+i*50;b.rect(f-14,34,28,2,'#8b90a8').rect(f-3,33,6,4,'#5d667e')}
 const stall=(x,w,name,c,food)=>{b.rect(x,62,w,102,'#f4e6d0');b.rect(x+4,84,w-8,40,'#5a3a34');b.rect(x,58,w,20,c[1]).rect(x,58,w,2,c[2]).rect(x,76,w,2,c[0]);b.text(name,x+(w-name.length*6+1)/2,65,'#ffffff',c[0]);for(let i=0;i<w/8-1;i++)b.rect(x+4+i*8,88,6,10,food[i%food.length]).rect(x+4+i*8,88,6,2,'#fff6df');b.rect(x+4,100,w-8,2,'#8a6a54');b.slab(x,122,w,42,['#8b90a8','#b9bfd2','#dde2ee','#ffffff']);for(let i=0;i<w/12-1;i++)b.rect(x+5+i*12,130,9,9,i%2?c[1]:'#ffffff').rect(x+5+i*12,142,9,9,i%2?'#ffffff':c[1])};
 stall(1624,104,'CHICKEN RICE',['#94181a','#cc2a20','#ff8a5c'],['#eed6a6','#c98a50','#f8e0b0']);stall(1744,92,'SATAY KING',['#8f5a08','#d88a18','#ffd070'],['#a8602a','#c97a2a','#7a3a1a']);stall(2024,96,'ICE KACANG',['#0d5a5e','#14827f','#7fd9c2'],['#ff9cc0','#8fe0d0','#ffe46a']);stall(2134,92,'KOPI TEH',['#2c1450','#6838a8','#bd92ee'],['#5a2d14','#a8602a','#ffffff']);
 b.slab(1890,108,120,56,['#5e4a34','#94785a','#c4a884','#ecd8b8']);b.rect(1896,118,108,10,'#fff6df');b.text('TRAY RETURN',1918,120,'#94181a');for(let j=0;j<2;j++)for(let i=0;i<6;i++)b.rect(1898+i*18,134+j*12,14,3,['#cc2a20','#f2b81e','#14827f'][(i+j)%3]).rect(1898+i*18,137+j*12,14,2,'#5e4a34');
 for(const x of[1668,1798]){b.rect(x-3,146,6,18,'#747f98');b.ell(x,147,29,5,'#c4510d');b.ell(x,145,29,4.6,'#ffedc9');for(const d of[-36,36]){b.rect(x+d-2,156,4,8,'#747f98');b.ell(x+d,155,8,2.8,'#ee4c30')}}
 return b};
let F,N;const get=()=>{F=F||far();N=N||near();return[F,N]};
// paint what the camera sees
const paint=(b,cam)=>{const[f,n]=get(),x0=Math.round(cam),x1=Math.round(cam*FAR),W=b.w,d=b.d;for(let y=0;y<H;y++){const o=y*W,p=y*f.w+x1,q=y*n.w+x0;for(let x=0;x<W;x++)d[o+x]=n.d[q+x]||f.d[p+x]}return b};
return{paint,get};
})();
if(typeof module!=='undefined')module.exports=LEVEL;
