// Three ways to play behind one set of calls: alone, over a Cloudflare room, or over a claude.ai page's own live room.
// on = {who(info), frame(array), end(reason), ping(ms)}
const NET=(()=>{
const now=()=>performance.now();
// runs a Room here, on a steady clock that catches up after a hiccup
const local=(room,each,out,held=()=>false)=>{let last=now(),owed=0;const id=setInterval(()=>{const t=now();if(held()){last=t;return}owed=Math.min(6,owed+(t-last)*SIM.TPS/1000);last=t;while(owed>=1){owed--;const f=room.tick(each);if(f)out(f)}},1000/60);return()=>clearInterval(id)};
const solo=on=>{const room=new ROOM.Room('',(id,m)=>queueMicrotask(()=>on.who(m))),stop=local(room,1,on.frame,()=>rest);let rest=false;room.join(1);return{here:true,pause(v){rest=v},seat:k=>room.seat(1,k),start:()=>room.start(1),input:a=>room.input(1,a),leave:stop,room}};
// a guest sends on every change, and a few times a second in between, never more than 20 a second
const pace=send=>{let last=0,key='',timer=0,cur=null;const go=()=>{timer=0;if(!cur)return;last=now();key=cur.slice(1).join();send(cur)};return a=>{cur=a;const k=a.slice(1).join(),t=now()-last;if(k!==key?t>=50:t>=200)go();else if(k!==key&&!timer)timer=setTimeout(go,50-t)}};
const cloud=(code,on)=>new Promise((ok,no)=>{
 let ws,open=false,dead=false,tries=0,want=-1,beat;const say=o=>{if(ws&&ws.readyState===1)ws.send(JSON.stringify(o))};
 const link=()=>{ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws/'+code);ws.binaryType='arraybuffer';
  ws.onopen=()=>{open=true;tries=0;if(want>=0)say({seat:want});beat=setInterval(()=>say({ping:Math.round(now())}),2000);ok(api)};
  ws.onmessage=e=>{if(typeof e.data!=='string'){on.frame(Array.from(new Int16Array(e.data)));return}let m;try{m=JSON.parse(e.data)}catch{return}if(m.t==='who')on.who(m);if(m.t==='pong')on.ping(now()-m.ping);if(m.t==='bye'){dead=true;on.end(m.why)}};
  ws.onclose=()=>{clearInterval(beat);if(dead)return;if(!open&&tries>1){dead=true;no(Error('closed'));return}if(tries++>6){dead=true;on.end('lost');return}on.gap&&on.gap();setTimeout(link,Math.min(4000,300*2**tries))}};
 const input=pace(a=>{if(ws&&ws.readyState===1)ws.send(new Int16Array(a))});
 const api={here:false,seat:k=>{want=k;say({seat:k})},start:()=>say({go:1}),input,leave(){dead=true;clearInterval(beat);ws&&ws.close()}};link()});
// claude.ai: everyone's page shares one small object each. The host's holds the frame, a guest's holds their thumbs.
const claude=async(lobby,code,on,host)=>{
 const r=await lobby.join('sq-'+code),me=()=>r.peers().find(p=>p.sameTab)?.peer;let off=[],stop=()=>{};
 if(host){const room=new ROOM.Room(code,(id,m)=>{if(id==='me'){queueMicrotask(()=>on.who(m));r.presence({w:[...m.seats,m.on?1:0,m.n]}).catch(()=>{})}});room.join('me');const t0=Date.now();
  await r.presence({h:t0,w:[0,0,0,0,0,1]});let seats={},n=0;
  const pub=()=>{const o={};for(const[id,m]of room.who)if(id!=='me')o[id]=m.seat;r.presence({m:o}).catch(()=>{})};
  off.push(r.onPeers(c=>{for(const p of c.left)if(room.who.has(p.peer)){room.leave(p.peer);pub()}
   for(const p of c.peers){if(p.sameTab||p.kind!=='viewer')continue;const q=p.presence;if(!q||q.g!==1)continue;if(!room.who.has(p.peer)){if(!room.join(p.peer))continue;pub()}
    if(q.go&&q.go!==seats[p.peer+'g']){seats[p.peer+'g']=q.go;if(!room.w||room.w.state>1)room.start(p.peer)}
    if(Number.isInteger(q.k)&&q.k!==seats[p.peer]){seats[p.peer]=q.k;room.seat(p.peer,q.k);pub()}
    if(Array.isArray(q.i))room.input(p.peer,q.i)}}));
  stop=local(room,1,f=>{on.frame(f);if(++n%2===0||f[2]>1)r.presence({f}).catch(()=>{})});
  return{here:true,room,seat:k=>room.seat('me',k),start:()=>room.start('me'),input:a=>room.input('me',a),leave(){stop();off.forEach(f=>f());r.leave().catch(()=>{})}}}
 let boss=null,lastF=null,lastW='',seen=0,mine=-1,over=false;
 const read=()=>{const all=r.peers().filter(p=>p.presence&&p.presence.h>0);if(!boss&&all.length)boss=all.sort((a,b)=>a.presence.h-b.presence.h)[0].peer;const h=r.peers().find(p=>p.peer===boss);if(!h)return;seen=now();const q=h.presence;
  if(Array.isArray(q.f)&&q.f!==lastF){lastF=q.f;if(q.f.length<1500&&q.f.every(Number.isInteger))on.frame(q.f)}
  if(Array.isArray(q.w)&&q.w.length>=6){const id=me(),k=q.m&&id in q.m?q.m[id]:-1,key=q.w.join()+k;if(key!==lastW){lastW=key;on.who({t:'who',code,seats:q.w.slice(0,4).map(v=>v?1:0),you:Number.isInteger(k)?k:-1,on:!!q.w[4],n:+q.w[5]||1})}}};
 await r.presence({g:1,k:-1});off.push(r.onPeers(c=>{if(boss&&c.left.some(p=>p.peer===boss)&&!over){over=true;on.end('host')}else read()}));
 for(let i=0;i<40&&!boss;i++){read();if(!boss)await new Promise(s=>setTimeout(s,150))}
 if(!boss){off.forEach(f=>f());r.leave().catch(()=>{});throw Error('nobody')}
 lastW='';read();
 const input=pace(i=>r.presence({i}).catch(()=>{}));
 return{here:false,seat:k=>{mine=k;r.presence({k}).catch(()=>{})},start:()=>r.presence({go:Date.now()}).catch(()=>{}),input,leave(){over=true;off.forEach(f=>f());r.leave().catch(()=>{})}}};
return{solo,cloud,claude,pace};
})();
if(typeof module!=='undefined')module.exports=NET;
