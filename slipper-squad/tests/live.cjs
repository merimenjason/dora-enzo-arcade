// Opens a room on the live site, starts a game with one pretend phone and checks that frames arrive. BASE=https://... node tests/live.cjs
const B=process.env.BASE,wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const r=await fetch(B+'/new',{method:'POST'});if(!r.ok)throw Error('/new answered '+r.status);const{code}=await r.json();let frames=0,who=null,rtt=0;
 const s=new WebSocket(B.replace('http','ws')+'/ws/'+code,{headers:{origin:B}});s.binaryType='arraybuffer';s.onmessage=e=>{if(typeof e.data!=='string'){frames++;return}const m=JSON.parse(e.data);if(m.t==='who')who=m;if(m.t==='pong')rtt=Math.round(performance.now()-m.ping)};
 await new Promise((ok,no)=>{s.onopen=ok;s.onerror=()=>no(Error('the room refused the connection'))});s.send('{"seat":0}');await wait(500);s.send('{"go":1}');s.send(JSON.stringify({ping:performance.now()}));await wait(4000);
 if(!who||who.you!==0||frames<20)throw Error('room did not play: '+JSON.stringify(who)+' '+frames+' frames');console.log('live room',code,'played:',frames,'frames in 4 seconds, round trip',rtt,'ms from here');process.exit(0)})().catch(e=>{console.error('::error::'+e.message);process.exit(1)});
