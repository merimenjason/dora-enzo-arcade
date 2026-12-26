// Checks the room server's edges on this machine: wrong site, full room, bad messages, flooding, taking over, replaying.
const A=require('assert'),B='127.0.0.1:8799',wait=ms=>new Promise(r=>setTimeout(r,ms));
const open=(code,origin='http://'+B)=>new Promise((ok,no)=>{const s=new WebSocket(`ws://${B}/ws/${code}`,{headers:{origin}}),c={s,msgs:[],frames:0};s.binaryType='arraybuffer';s.onopen=()=>ok(c);s.onerror=()=>no(Error('refused'));s.onclose=e=>c.closed=e.code;s.onmessage=e=>{if(typeof e.data==='string')c.msgs.push(JSON.parse(e.data));else{c.frames++;c.last=new Int16Array(e.data)}};c.who=()=>c.msgs.filter(m=>m.t==='who').at(-1);c.say=o=>s.send(typeof o==='string'?o:JSON.stringify(o))});
(async()=>{const{code}=await(await fetch(`http://${B}/new`,{method:'POST'})).json();
 await A.rejects(open(code,'https://evil.example'));await A.rejects(open('not-aword'));
 const l=[];for(let i=0;i<8;i++)l.push(await open(code));await wait(100);A.equal(l[0].who().n,8);const x=await open(code);await wait(150);A.equal(x.msgs[0].why,'full');
 l[0].say('{bad');l[0].say({seat:99});l[0].say({seat:'1'});l[0].say('x'.repeat(500));l[0].s.send(new Uint8Array(3));l[0].say({go:1});await wait(100);A.equal(l[0].who().on,false);
 l[0].say({seat:1});await wait(80);l[1].say({seat:1});await wait(80);A.equal(l[1].who().you,-1);l[1].say({go:1});await wait(80);A.equal(l[1].who().on,false,'someone without a hero started it');
 l[0].say({go:1});await wait(500);A(l[7].frames>4);const f=l[7].last;A.equal(f[11+9]&1,1);A.equal(f[11]&1,0);l[2].say({seat:0});await wait(150);A.equal(l[7].last[11]&1,1,'late joiner');l[2].s.close();await wait(200);A.equal(l[7].last[11]&1,0,'helper did not take over');
 for(let i=0;i<120;i++)l[3].s.send(new Int16Array([i,0,0,0]));await wait(300);A.equal(l[3].closed,1008);A(l[0].frames>5);
 for(const c of l)c.s.close();await wait(300);const y=await open(code);await wait(100);A.equal(y.who().on,false,'empty room kept its game');console.log('server edges: ok');process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
