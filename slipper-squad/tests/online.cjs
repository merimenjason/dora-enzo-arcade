// Four pretend phones play one game through the real room server on this machine, over a slow, uneven line.
// First: npx wrangler dev --port 8799. Then: node tests/online.cjs PEOPLE DELAY_MS JITTER_MS SECONDS
const[people=4,delay=60,jitter=30,secs=60]=process.argv.slice(2).map(Number),D=__dirname+'/../public/';
const SIM=require(D+'sim.js'),fs=require('fs'),vm=require('vm');const base='127.0.0.1:8799';
const stats={out:0,outBytes:0,in:0,inBytes:0};
class Slow{ // a WebSocket with lag both ways, in order
 constructor(u){this.s=new WebSocket(u,{headers:{origin:'http://'+base}});this.s.binaryType='arraybuffer';this.at=0;this.bt=0;const lag=k=>{const t=Math.max(this[k],performance.now()+delay/2+Math.random()*jitter);this[k]=t+.01;return t-performance.now()};this.lag=lag;
  this.s.onopen=()=>this.onopen();this.s.onclose=e=>this.onclose(e);this.s.onmessage=e=>{stats.in++;stats.inBytes+=e.data.byteLength||e.data.length;setTimeout(()=>this.onmessage(e),lag('bt'))}}
 get readyState(){return this.s.readyState}send(d){stats.out++;stats.outBytes+=d.byteLength||d.length;setTimeout(()=>this.s.readyState===1&&this.s.send(d),this.lag('at'))}close(){this.s.close()}}
const phone=async(code,seat)=>{const c=vm.createContext({SIM,ROOM:require(D+'room.js'),location:{protocol:'http:',host:base},WebSocket:Slow,performance,setTimeout,clearTimeout,setInterval,clearInterval,queueMicrotask,Int16Array,Array,JSON,Math,Date,console,Error});vm.runInContext(fs.readFileSync(D+'net.js','utf8')+';self_=NET',Object.assign(c,{self_:null}));
 const V=require(D+'view.js').make(),p={info:null,seat,V,snap:[],pings:[],j:0,s:0,last:null,jumpiness:[]};
 p.net=await c.self_.cloud(code,{who:m=>{p.info=m;if(m.on&&m.you>=0&&!p.on){p.on=1;V.reset(false,m.you)}},frame:a=>{p.a=a;V.frame(Array.from(a),performance.now())},ping:v=>p.pings.push(v),end:w=>p.end=w});p.net.seat(seat);return p};
(async()=>{const code=(await(await fetch('http://'+base+'/new',{method:'POST'})).json()).code;console.log('code word',code);const ps=[];for(let k=0;k<people;k++)ps.push(await phone(code,k));await new Promise(r=>setTimeout(r,600));console.log('seats',ps[0].info.seats.join(''));ps[0].net.start();
 const t0=performance.now();let last=t0,cost=[];await new Promise(done=>{const id=setInterval(()=>{const t=performance.now(),ms=t-last;last=t;for(const p of ps){if(!p.on)continue;const v=p.V.cur;let i={b:0,j:0,s:0};if(v){ // steer by what this phone shows
    const w={t:v.t,p:v.p.map(q=>({...q})),foes:v.foes,shots:v.shots,in:[],packs:SIM.PACKS.map((_,k)=>v.packs>>k&1?8:0),wall:v.clear?v.wall:v.wall};w.in[p.seat]={b:0,j:p.j,s:p.s};if(v.state<2)i=SIM.bot(w,w.p[p.seat],p.seat===0);p.j=i.j;p.s=i.s}
   const inp=[0,i.b,p.j,p.s],sent=p.V.kick(ms,inp);if(sent.length)p.net.input(Array.from(sent[sent.length-1]));const me0=p.V.me&&p.V.me.x,n=p.V.draw(performance.now(),inp,{});
   if(n){const m=n.p[p.seat];if(p.last&&!m.down&&!p.last.down){const jump=Math.abs(m.x-p.last.x)/Math.max(1,ms/33.3);p.jumpiness.push(jump)}p.last={x:m.x,down:m.down};p.state=n.state;p.done=SIM.done(n.packs)}}
  if(t-t0>secs*1000||ps.every(p=>p.state>1)){clearInterval(id);done(t-t0)}},16)}).then(ms=>{const s=ms/1000;console.log('played',s.toFixed(0)+'s','ended',ps.map(p=>p.state).join(),'unchoped',ps.map(p=>p.done).join());
   console.log('round trip ms',ps.map(p=>Math.round(p.pings.reduce((a,b)=>a+b,0)/p.pings.length)).join(),'shown behind by ms',ps.map(p=>Math.round(p.V.delay)).join());
   for(const p of ps){const j=p.jumpiness.sort((a,b)=>a-b);console.log(' phone',p.seat,'own hero pixels a tick: middle',j[j.length>>1].toFixed(2),'99%',j[j.length*.99|0].toFixed(2),'most',j[j.length-1].toFixed(1))}
   console.log('per phone: sends',(stats.out/s/people).toFixed(1),'a second, receives',(stats.in/s/people).toFixed(1),'a second,',Math.round(stats.inBytes/s/people/1024*10)/10,'KB a second');if(ps.some(p=>p.jumpiness.length<100||p.state<1||p.end))throw Error('a phone never got going')});
 process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
