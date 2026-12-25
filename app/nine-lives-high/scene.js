import {stages,col,row,valid,center,dist,resolveTurn,forecast,savedCount,readStage} from '../../lib/nine-lives-high-game'
export function mount(root){
const keys=new AbortController();
let frameId=0;
function load(key){try{return localStorage.getItem('nine-lives-high:'+key)}catch{return null}}
function store(key,value){try{localStorage.setItem('nine-lives-high:'+key,String(value))}catch{/* storage disabled */}}

const $=q=>root.querySelector(q),board=$('canvas'),ctx=board.getContext('2d'),modal=$('dialog'),tools=[...root.querySelectorAll('.tools button')];
const sprites=['/nine-lives-high/s0.webp','/nine-lives-high/s1.webp','/nine-lives-high/s2.webp','/nine-lives-high/s3.webp','/nine-lives-high/s4.webp','/nine-lives-high/s5.webp'].map(url=>{let img=new Image;img.src=url;return img});

let stage=readStage(load("crossing")),t=0,shield=null,pending=null,fish=true,tool=0,choice=null,cursor=4,history=[],anim=null,failed=false,won=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const level=()=>stages[stage],route=()=>level().route,marks=()=>level().paws[t]||[],saved=()=>savedCount(stage,t);
function tileAt(e){
 const r=board.getBoundingClientRect(),x=(e.clientX-r.left)*1672/r.width-820,y=(e.clientY-r.top)*941/r.height-410;
 const i=Math.round((38*x+66*y)/4332),j=Math.round((81*y-19*x)/4332);
 return i>=0&&i<=5&&j>=0&&j<=5?i*10+j:null
}
const exposure=n=>forecast(stage,t,n);
const plan=()=>resolveTurn(stage,t,tool,choice,pending??shield);
let audio,muted=load("mute")==="1";
function note(f=580,d=.09,delay=0,type='sine',vol=.05){
 if(muted||!window.AudioContext)return;
 audio??=new AudioContext();if(audio.state==='suspended')audio.resume();
 const o=audio.createOscillator(),g=audio.createGain(),s=audio.currentTime+delay;
 o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.0001,s);g.gain.exponentialRampToValueAtTime(vol,s+.008);g.gain.exponentialRampToValueAtTime(.0001,s+d);
 o.connect(g).connect(audio.destination);o.start(s);o.stop(s+d+.01)
}
function soundIcon(){
 $('#sound').setAttribute('aria-pressed',String(!muted));
 $('#sound').innerHTML='<svg viewBox="0 0 24 24"><path fill="currentColor" d="M2 8h5l6-5v18l-6-5H2z"/><path d="'+(muted?'M16 9l6 6m-6 0 6-6':'M16 8q4 4 0 8M19 5q7 7 0 14')+'" stroke="currentColor" fill="none" stroke-width="2.4" stroke-linecap="round"/></svg>'
}
$('#sound').onclick=()=>{muted=!muted;store("mute",muted?"1":"0");soundIcon();note()};soundIcon();
function hint(text,kind=''){$('#hint').textContent=text;$('#hint').className=kind}
function refresh(){
 $('#turn').textContent='TURN '+String(t+(won?0:1)).padStart(2,'0');$('#counter').textContent=saved()+'/3';
 $('#end').disabled=!!anim||won||failed;$('#undo').disabled=!!anim||(!history.length&&choice===null&&!tool&&pending===null);$('#help').disabled=!!anim;
 tools.forEach((el,i)=>{
  const spent=(i===1&&!fish)||(i===2&&shield!==null);
  el.dataset.spent=String(spent);
  el.disabled=!!anim||spent;
  el.setAttribute('aria-pressed',String(i===tool))});
 const {hits}=plan();
 root.dataset.crossing=String(stage+1);root.dataset.moving=String(!!anim);
 if(anim)return hint(anim.hits.length?'Look out!':'Crossing…');
 if(won)return hint('Everyone aboard!','good');
 if(choice!==null)return hits.length?hint('Still in danger! Move the lure or switch tools.','warn'):hint('Route clear! End turn to move.','good');
 if(tool===2)return hint('Tap a route tile. Numbers show how many hits it can block.');
 if(tool===1)return hint('Tap an empty square to lure both paws once.');
 if(hits.length>1)return hint(fish?'Two threats! Use the fish or a box plus the laser.':shield===null?'Shield one tile with the box, then aim the laser.':'Rewind to save the fish for this turn.','warn');
 if(hits.length)return hint(pending!==null?'Box placed! Now lure the other paw off the route.':'Tap an empty tile to pull the nearest paw away.','warn');
 hint(t===0?'Get 3 ducklings to the bus. End turn to walk one tile.':'Path clear. End turn to walk one tile.','good')
}
function select(i){
 if(anim||won||failed||tools[i].disabled)return;
 tool=i;choice=null;note([770,560,410][i]);refresh();
 if(!tool)hint('Tap an empty tile to redirect the nearest paw.')
}
tools.forEach((el,i)=>el.onclick=()=>select(i));
function aim(n){
 if(anim||won||failed||n===null)return;
 const onRoad=route().includes(n);
 if(tool===2&&(!onRoad||route().indexOf(n)<=t)){hint('Place the box on the ducklings’ route.','warn');note(180);return}
 if(tool!==2&&(onRoad||marks().includes(n))){hint('Choose an empty square away from the route.','warn');note(185);return}
 cursor=n;if(tool===2){pending=n;tool=0;choice=null}else choice=n;note(650);note(880,.06,.05);refresh()
}
board.onclick=e=>aim(tileAt(e));
let hover=null;
board.onpointermove=e=>{hover=tileAt(e);board.style.cursor=hover===null?'default':'crosshair'};
board.onpointerleave=()=>hover=null;
function endTurn(){
 if(anim||failed||won||modal.open)return;
 if(tool&&choice===null){hint('Place your tool or select the laser to skip.');return}
 history.push({t,fish,shield});const action=plan(),boarding=route().slice(t+1,t+4).includes(55);
 anim={...action,strikes:strikesFor(action.paws),boarding,start:performance.now(),duration:reduced?80:boarding?1560:1260};
 if(tool===1)fish=false;
 note(195,.15,0,'triangle',.08);refresh()
}
$('#end').onclick=endTurn;
function finish(){
 const {hits,cover}=anim;anim=null;
 if(hits.length){failed=true;note(294,.18);note(196,.35,.13);refresh();return show('lost')}
 const before=saved();shield=cover;pending=null;t++;choice=null;tool=0;
 if(saved()>before){note(740);note(990,.17,.09)}else note(520,.08);
 if(saved()===3){won=true;store("crossing",(stage+1)%stages.length);note(1245,.22,.22);note(1480,.34,.36);show('won')}
 refresh()
}
function reset(index=stage){
 stage=index;store("crossing",stage);t=0;pending=null;fish=true;shield=null;choice=null;cursor=4;tool=0;history=[];failed=won=false;hover=null;refresh()
}
function undo(){
 if(anim)return;
 if((choice!==null||tool)&&!failed){choice=null;tool=0}
 else if(pending!==null&&!failed){pending=null}
 else if(history.length){pending=null;const old=history.pop();t=old.t;fish=old.fish;shield=old.shield;tool=0;choice=null;failed=won=false}
 note(370);refresh()
}
$('#undo').onclick=undo;
function show(mode){
 const help=mode==='help',last=stage===stages.length-1;
 let title=help?'Nine Lives High':failed?'A close call!':last?'All nine aboard!':'All aboard!';
 let copy=help?'<p>Keep the tabby’s paws off the ducklings. Each turn, every duckling takes one step along the arrows. Red paw prints show where the cat will land. A red ! marks a duckling in danger.</p><section><img src="/nine-lives-high/s3.webp" alt=""><span><b>Laser · unlimited</b><br>Tap off the route to pull the closest paw there.</span></section><section><img src="/nine-lives-high/s4.webp" alt=""><span><b>Sardine · one per crossing</b><br>Pull both paws away for one turn.</span></section><section><img src="/nine-lives-high/s5.webp" alt=""><span><b>Box · one per crossing</b><br>Shelter a route tile, then aim your laser.</span></section><p>Use the laser or fish each turn. Placing the box is a free action. You can change your mind until you press <b>End Turn</b>. Undo takes you back one move.</p><small>1–3 tools · arrows + space aim · Enter move · Z undo</small>':failed?'<p>A paw blocked the crossing. Rewind and move the red paw off the next step, or protect the tile with a box.</p>':'<p>'+ (last?'Dora distracted the tabby and Enzo got all three groups home safely.':'Three ducklings made it to the bus. The next group is waiting at '+stages[stage+1].name+'.')+'</p>';
 modal.innerHTML='<small>Crossing '+(stage+1)+' / 3 · '+level().name+'</small><h1 id="heading">'+title+'</h1>'+copy+'<footer><button id="again">Restart crossing</button><button class="gold" id="go">'+(help?'Resume':failed?'Undo turn':last?'Play again':'Next crossing')+'</button></footer>';
 $('#again').onclick=()=>{modal.close();reset()};
 $('#go').onclick=()=>{modal.close();if(!help){if(failed)undo();else reset(last?0:stage+1)}};
 modal.oncancel=e=>{if(!help)e.preventDefault()};
 modal.showModal();$('#go').focus()
}
$('#help').onclick=()=>show('help');
document.addEventListener('keydown',e=>{
 if(e.target.tagName==='A'||modal.open||anim||e.altKey||e.metaKey||e.ctrlKey)return;
 const k=e.key.toLowerCase(),d={arrowleft:-10,arrowright:10,arrowdown:1,arrowup:-1}[k];
 if(d){if(valid(cursor+d)&&Math.abs(row(cursor+d)-row(cursor))<=1)cursor+=d;hover=cursor;board.focus()}
 else if(e.repeat)return;
 else if(k==='h')show('help');else if(k==='z')undo();else if(k==='escape')select(0);
 else if('123'.includes(k))select(+k-1);
 else if(k==='enter'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible')&&e.target.id!=='end')return;else if(k==='enter')endTurn();else if(k===' '&&e.target.tagName!=='BUTTON')aim(cursor);else return;
 e.preventDefault()
},{signal:keys.signal});
const tau=Math.PI*2,c=ctx;
function ellipse(x,y,w,h,color,angle=0){
 c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fill()
}
function segment(x,y,a,b,color,w){
 c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
}
function tile(n,style='grid',symbol=''){
 const [x,y]=center(n),grid=style==='grid';
 c.save();c.translate(x,y);c.transform(1,.235,-.815,.47,0,0);
 const [border,fill,glow]=({grid:['#fff7e252','#32243916',''],safe:['#65ffa1','#1edd7245','#00ff62'],danger:['#ff8e84','#ff454955','#ff1e20'],protect:['#ffd688','#ffb13766','#ffad1b'],focus:['#fffcde','#ffe4a626','#fff1b4']})[style];
 c.beginPath();c.roundRect(grid?-40.5:-38,grid?-40.5:-38,grid?81:76,grid?81:76,grid?0:7);
 c.fillStyle=fill;c.fill();
 if(!grid){c.shadowBlur=12;c.shadowColor=glow}
 c.lineWidth=grid?1.3:4;c.strokeStyle=border;c.stroke();
 c.fillStyle=border;
 if(symbol==='paw'){
  for(let i=0;i<4;i++)ellipse(i*14-21,-10-(i===1||i===2?9:0),6.5,9,border,(i-1.5)*.3);
  c.beginPath();c.moveTo(-21,12);c.bezierCurveTo(-10,-11,10,-11,21,12);c.bezierCurveTo(27,33,8,21,0,21);c.bezierCurveTo(-8,21,-27,33,-21,12);c.fill()
 }else if(symbol==='bus'){
  c.beginPath();c.roundRect(-24,-20,48,34,6);c.fill();
  for(let i=-1;i<=1;i++)c.clearRect(i*14-5,-14,10,13);
  for(let i of [-15,15]){ellipse(i,15,7,7,'#30865b');ellipse(i,15,5,5,border)}
  for(let i=-2;i<=2;i++)c.fillRect(i*13-4,27,8,9)
 }else if(symbol==='x'){
  c.shadowColor='#b20000';segment(-15,-19,15,19,'#fff8df',9);segment(15,-19,-15,19,'#fff8df',9)
 }else if(typeof symbol==='number'){
  c.rotate(({1:Math.PI/2,'-1':-Math.PI/2,10:0,'-10':Math.PI})[symbol]);
  for(let i of [-11,8]){
   c.beginPath();c.moveTo(i-10,-21);c.lineTo(i+6,0);c.lineTo(i-10,21);c.lineTo(i,21);c.lineTo(i+17,0);c.lineTo(i,-21);c.fill()
  }
 }
 c.restore()
}
function laser(n,time){
 const [x,y]=center(n);c.save();
 c.shadowBlur=10;c.shadowColor='#ff1331';
 segment(345,418,x,y,'#ff1037',4.6);segment(345,418,x,y,'#fff2db',1.8);
 for(let i=0;i<3;i++){
  let a=(i+(reduced?.5:time/920%1))/3;
  c.globalAlpha=1-a;c.strokeStyle='#ff393c';c.lineWidth=4;c.beginPath();c.ellipse(x,y,18+84*a,8+38*a,0,0,tau);c.stroke()
 }
 c.globalAlpha=1;ellipse(x,y,14,9,'#ff3a48');ellipse(x,y,8,5,'#fff');ellipse(346,419,4,4,'#ffecba');c.restore()
}
function marksOfSurprise(x,y,a){
 c.save();c.translate(x,y);c.rotate(a);c.fillStyle='#ffda43';c.shadowColor='#5e2917';c.shadowBlur=4;
 for(let i=-1;i<=1;i++){c.save();c.rotate(i*.47);c.beginPath();c.moveTo(-3,-14);c.lineTo(-5,-38);c.lineTo(5,-38);c.lineTo(3,-14);c.fill();c.restore()}c.restore()
}
function duck(x,y,frame,scale=1){
 const size=86*scale;
 ellipse(x,y,size*.38,size*.112,'#2e0e086e');
 if(sprites[frame].naturalWidth)c.drawImage(sprites[frame],x-size*.5,y-size*.89,size,size)
}
function lerp(a,b,p){return a+(b-a)*p}
// All positions are in the same 1672 × 941 scene coordinates as the tiles.
const pawsArt=['/nine-lives-high/paw0.webp','/nine-lives-high/paw1.webp','/nine-lives-high/paw2.webp','/nine-lives-high/paw3.webp'].map(src=>{const im=new Image();im.src=src;return im});
const clamp01=x=>Math.max(0,Math.min(1,x));
function ease(x){x=clamp01(x);return x*x*(3-2*x)}
const eyes=[
 [854,250,new Path2D('M799 248 C799 221 825 205 850 206 C880 206 906 232 917 264 Q917 269 908 273 C890 284 873 292 850 292 C823 292 799 276 799 248Z')],
 [1045,165,new Path2D('M997 176 C995 144 1017 118 1048 117 C1075 115 1095 132 1095 156 C1095 189 1063 214 1026 218 Q1006 223 1002 207 Q997 192 997 176Z')]
];
const gaze={x:555,y:562,time:0};
function lookAt(target,now){
 const dt=Math.max(0,now-gaze.time);gaze.time=now;
 const a=reduced?1:1-Math.exp(-dt/68);
 gaze.x+=a*(target[0]-gaze.x);gaze.y+=a*(target[1]-gaze.y);
 for(const [x,y,mask] of eyes){
  const dx=gaze.x-x,dy=gaze.y-y,dist=Math.hypot(dx,dy);
  const px=x+dx/dist*31,py=y+dy/dist*26-3;
  c.save();c.clip(mask);
  const white=c.createRadialGradient(x+6,y-14,4,x,y,62);
  white.addColorStop(0,'#ffe0c6');white.addColorStop(.68,'#efb48d');white.addColorStop(1,'#ae5a3c');
  c.fillStyle=white;c.fillRect(x-65,y-65,130,130);
  const amber=c.createLinearGradient(px,py-32,px,py+32);
  amber.addColorStop(0,'#502a11');amber.addColorStop(.6,'#9b5914');amber.addColorStop(1,'#d49020');
  ellipse(px,py,31,33,'#522809');ellipse(px,py,29,31,amber);
  const pupil=c.createLinearGradient(px,py-25,px,py+26);
  pupil.addColorStop(0,'#1f110f');pupil.addColorStop(1,'#44291a');
  ellipse(px,py,23,27,pupil);
  ellipse(px+5,py-20,3.6,4.3,'#ffefe6');ellipse(px+11,py-15,1.5,1.5,'#ffe7d5bb');
  ellipse(x+22,y-29,9,3,'#fff5d883',.68);
  c.shadowColor='#602508ba';c.shadowBlur=9;c.lineWidth=2;c.strokeStyle='#713318a6';c.stroke(mask);c.restore()
 }
}
// Strike times are relative to turn start. A fish draws both paws to the same spot.
function strikesFor(tiles){
 const sorted=tiles.slice().sort((a,b)=>center(a)[0]-center(b)[0]);
 return sorted.map((n,i)=>({n,side:i?1:-1,at:i?480:805,played:false}))
}
function pawPose({n,side,at},elapsed,now){
 const right=side===1,dt=elapsed-at;
 const [tx,ty]=center(n),hx=right?1225:855,hy=right?222:369;
 const advance=ease((dt+302)/296),back=ease((dt-84)/360);
 const reach=advance-back,lift=ease((dt+436)/160)-ease((dt+265)/230);
 const arc=Math.sin(Math.PI*reach);
 const x=lerp(hx,tx,reach)+side*(lift*25+arc*39);
 const y=lerp(hy,ty,reach)-lift*(right?48:22)-arc*45+(right?Math.sin(now/500)*4:0)*(1-reach);
 // A long cross-body swipe starts below the chin as the shoulder rolls forward.
 const across=right?clamp01((1010-tx)/410):clamp01((tx-890)/330);
 const ax=right?1284-215*across:765+165*across,ay=right?205+143*across:350+23*across;
 const theta=Math.atan2(ax-tx,ty-ay);
 const size=(right?303:154)*(1-reach)+(153+row(n)*10)*reach;
 return {right,x,y,ax,ay,theta,size,reach,lift,dt,tx,ty}
}
// Feather the top of the striped shaft into the shoulder. Cache once after decode.
let foreleg,resting;
function prepareArm(){
 foreleg=document.createElement('canvas');foreleg.width=264;foreleg.height=486;
 const g=foreleg.getContext('2d');
 g.drawImage(pawsArt[3],124,0,264,486,0,0,264,486);
 g.globalCompositeOperation='destination-in';
 const fade=g.createLinearGradient(0,0,0,486);
 fade.addColorStop(0,'transparent');fade.addColorStop(.21,'black');fade.addColorStop(.87,'black');fade.addColorStop(1,'transparent');
 g.fillStyle=fade;g.fillRect(0,0,264,486);
 resting=document.createElement('canvas');resting.width=620;resting.height=640;
 const r=resting.getContext('2d');r.drawImage(pawsArt[2],0,0);
 r.globalCompositeOperation='destination-in';const soft=r.createLinearGradient(0,312,0,403);
 soft.addColorStop(0,'transparent');soft.addColorStop(1,'black');r.fillStyle=soft;r.fillRect(0,0,620,640)
}
function drawPaw(p){
 const {x,y,right,reach,lift,size,theta,dt,tx,ty,ax,ay}=p;
 const phase=ease((reach-.08)/.51);
 const down=ease((reach-.52)/.28);
 const squash=1-.085*Math.exp(-Math.abs(dt-14)/54);
 const angle=lerp(right?.17:-.18,theta*.5,phase);
 const ankleX=x+Math.sin(angle)*size*.39,ankleY=y-size*lerp(right?-.1:.18,.44,phase);
 // Extend the striped forearm from the shoulder to the wrist. Its angle
 // follows the reach while the toes swing through three separate drawings.
 if(reach>.16){
  const dx=ankleX-ax,dy=ankleY-ay,len=Math.hypot(dx,dy),w=size*1.04;
  c.save();c.translate(ax,ay);c.rotate(Math.atan2(-dx,dy));
  c.globalAlpha=ease((reach-.16)/.38);
  c.drawImage(foreleg,-w/2,-w*.49,w,len+w*.76);
  c.restore()
 }
 c.save();
 if(!right){
  // The near cheek hides the resting wrist while the toes peek out from below.
  c.beginPath();c.moveTo(0,0);c.lineTo(704,0);c.lineTo(704,294);c.bezierCurveTo(747,320,817,325,867,314);c.lineTo(1010,320);c.lineTo(1672,310);c.lineTo(1672,941);c.lineTo(0,941);c.clip()
 }
 c.translate(x,y);c.rotate(angle);
 function frame(i,opacity){
  if(opacity<=0)return;
  const width=size*(i===0?1.24:i===1?1.21:1.17);
  const h=width*pawsArt[i].height/pawsArt[i].width*squash;
  c.save();c.globalAlpha=opacity;
  if(!right)c.scale(-1,1);
  const foot=i===0?.56:i===1?.61:.79;
  const offset=lerp(foot,.84,phase);
  c.drawImage(!right&&i===2&&phase<.1?resting:pawsArt[i],-width*(i===2?.5:.45),-h*offset,width,h);
  c.restore()
 }
 const flip=right?ease((reach-.03)/.22):1-ease(lift*2+reach*3);
 if(right){frame(0,1-flip);frame(1,flip*(1-down));frame(2,down)}
 else{frame(1,(1-flip)*(1-down));frame(2,Math.max(flip,down))}
 c.restore();
 if(dt>=0&&dt<290){
  const u=dt/290;
  c.save();c.globalAlpha=1-u;c.lineWidth=5;c.strokeStyle='#ffe4ac';c.beginPath();c.ellipse(tx,ty,54+u*112,22+u*58,0,0,tau);c.stroke();
  for(let j=0;j<16;j++)ellipse(tx+Math.cos(j*2.4)*(65+u*128),ty+Math.sin(j*2.4)*(23+u*55)-Math.sin(u*Math.PI)*34,5,4,'#ffce79');c.restore()
 }
}
function catMotion(now,paws,hits){
 const clock=reduced?0:now;
 const strikes=anim?.strikes??strikesFor(paws.length?paws:[22,31]);
 const elapsed=anim&&!reduced?Math.max(0,now-anim.start):-1000;
 const positions=strikes.map(s=>pawPose(s,elapsed,clock));
 const preview=!anim&&!modal.open&&choice===null&&hover!==null&&!route().includes(hover)&&!marks().includes(hover);
 const beam=tool!==0?null:choice??(preview?hover:hits.length?null:stage===2?3:4);
 const focus=beam??(tool===1?choice:null)??(elapsed>590?strikes[0].n:strikes[1].n);
 lookAt(center(focus),now);
 for(let i=0;i<2;i++){
  const p=positions[i],s=strikes[i];
  if(!s.played&&p.dt>=0){note(i?124:102,.19,0,'triangle',.14);note(64,.15,0,'sine',.12);s.played=true}
  const onFloor=ease((p.reach-.55)/.45);
  ellipse(p.x,p.right?lerp(365,p.ty,p.reach):lerp(381,p.ty,p.reach),p.size*.5,p.size*.1,'rgba(42,15,7,'+(.14+onFloor*.23)+')')
 }
 return {positions,beam}
}

function paint(now){
 if(keys.signal.aborted)return;
 if(anim&&now-anim.start>=anim.duration)finish();
 let u=anim?Math.max(0,Math.min(1,(now-anim.start)/anim.duration)):0;
 const ms=reduced?0:now,r=route(),{paws,cover,hits}=plan();
 c.clearRect(0,0,1672,941);c.lineJoin='round';c.lineCap='round';
 for(let x=0;x<6;x++)for(let y=0;y<6;y++)tile(10*x+y);
 for(let i=t;i<r.length;i++)tile(r[i],r[i]===cover?'protect':'safe',i===r.length-1?'bus':r[i+1]-r[i]);
 if(hover!==null&&!anim&&!modal.open){
  tile(hover,'focus');
  if(tool===0&&choice===null&&!r.includes(hover)&&!paws.includes(hover)&&paws.length===2){
   const near=dist(paws[0],hover)<=dist(paws[1],hover)?paws[0]:paws[1];
   c.save();c.setLineDash([4,8]);segment(...center(near),...center(hover),'#fff1bc',3);c.restore()
  }
 }
 for(const n of new Set(paws)){
  if(n===cover)continue;
  tile(n,'danger',hits.includes(n)&&ms%1000>520?'x':'paw');

 }
 if(cover!==null){
  const [x,y]=center(cover);c.drawImage(sprites[5],x-39,y-54,78,78)
 }
 const {positions,beam}=catMotion(now,paws,hits);
 if(beam!==null)laser(beam,ms);
 if(tool===1&&choice!==null){
  let [x,y]=center(choice);c.drawImage(sprites[4],x-40,y-44,80,80)
 }
 marksOfSurprise(312,344,.83);marksOfSurprise(1297,660,.46);
 const count=saved();
 for(let i=0;i<count;i++)duck(1404-i*71,708+i*12+Math.sin(ms/400+i)*1.5,i%2,1.02);
 for(let i=0;i<3&&!won;i++){
  const j=t+i;if(j>=r.length-1)continue;
  let [x,y]=center(r[j]),[a,b]=center(r[j+1]);
  const exit=r[j+1]===55,walking=anim&&!hits.length;
  if(walking){
   let p=Math.min(1,Math.max(0,(u-.055)/(anim.boarding?.24:.31)));
   x=lerp(x,a,p);y=lerp(y,b,p)-Math.sin(p*Math.PI)*13;
   if(exit&&p===1){
    let k=Math.min(1,(u-.295)/.705);
    x=lerp(a,1404-count*71,k);y=lerp(b,708+count*12,k)+Math.sin(Math.PI*k)*35-Math.abs(Math.sin(k*5*Math.PI))*9
   }
  }
  duck(x,y+6+Math.sin(ms/360+i)*1.8,walking?[0,1,2,0][Math.floor(u*14)%4]:hits.includes(r[j+1])?2:i%2,.89+row(r[j])*.026)
  if(!anim&&hits.includes(r[j+1])){
   const yy=y-81+Math.sin(ms/160)*3;
   c.save();c.shadowColor='#75001a';c.shadowBlur=7;ellipse(x,yy,15,15,'#e92636');c.fillStyle='white';c.font='900 24px Arial';c.textAlign='center';c.fillText('!',x,yy+8);c.restore()
  }
 }
 positions.sort((a,b)=>a.y-b.y).forEach(drawPaw);
 if(tool===2&&!anim){
   for(const n of r.slice(t+1)){
    const hits=exposure(n);if(!hits)continue;
    const [x,y]=center(n);
    ellipse(x,y,17,17,hits>1?'#ffca47':'#ffecc7');c.fillStyle='#3d2231';c.font='900 23px Arial';c.textAlign='center';c.fillText(hits,x,y+8)
   }
 }
 frameId=requestAnimationFrame(paint)
}
refresh();Promise.all([...sprites,...pawsArt].map(im=>im.decode())).then(()=>{if(!keys.signal.aborted){prepareArm();root.dataset.ready="true";frameId=requestAnimationFrame(paint)}});

return ()=>{keys.abort();cancelAnimationFrame(frameId);audio?.close()}
}
