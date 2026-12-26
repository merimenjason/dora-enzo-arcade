// One game room. The Cloudflare server runs this, and so does a phone that hosts a game or plays alone.
// send(id, message): message is an array of whole numbers (a frame) or an object (who is in the room).
const ROOM=(()=>{
const SIM_=typeof SIM!=='undefined'?SIM:require('./sim.js');
const MAX=8,WORDS=[['kaya','kopi','teh','milo','laksa','satay','durian','pandan','roti','prata','sambal','rojak','popiah','mantou','chendol','otah','mochi','ondeh','bandung','cheng'],
 ['tiger','otter','mynah','gecko','crab','stingray','hornbill','heron','python','turtle','squirrel','pigeon','lizard','rooster','mantis','prawn','cricket','macaque','civet','eagle']];
const word=(r=Math.random)=>WORDS.map(w=>w[Math.floor(r()*w.length)]).join('-');
const tidy=s=>{const m=String(s||'').toLowerCase().replace(/[^a-z]+/g,'-').replace(/^-|-$/g,'').match(/^([a-z]{2,12})-([a-z]{2,12})$/);return m&&WORDS[0].includes(m[1])&&WORDS[1].includes(m[2])?m[0]:''};
class Room{
 constructor(code,send){this.code=code;this.send=send;this.who=new Map();this.w=null;this.n=0}
 join(id){if(this.who.size>=MAX)return false;this.who.set(id,{seat:-1,at:0});this.tell();return true}
 leave(id){const m=this.who.get(id);if(!m)return;if(m.seat>=0)this.free(m.seat);this.who.delete(id);if(!this.who.size)this.w=null;this.tell()}
 free(k){if(this.w){this.w.p[k].human=0;this.w.in[k]=SIM_.none()}}
 seats(){const s=[0,0,0,0];for(const m of this.who.values())if(m.seat>=0)s[m.seat]=1;return s}
 seat(id,k){const m=this.who.get(id);if(!m||!Number.isInteger(k)||k<-1||k>3||(k>=0&&k!==m.seat&&this.seats()[k]))return false;if(m.seat>=0&&m.seat!==k)this.free(m.seat);m.seat=k;if(k>=0&&this.w)this.man(k);this.tell();return true}
 man(k){const p=this.w.p[k];p.human=1;p.ack=0;p.age=0;this.w.in[k]={b:0,j:p.j,s:p.sj};if(p.down){p.down=0;p.hp=2;p.inv=80}}
 start(id,seed=(Math.random()*1e6|0)+1){const m=this.who.get(id);if(!m||m.seat<0||(this.w&&this.w.state<2))return false;this.w=SIM_.create(seed);this.seats().forEach((s,k)=>s&&this.man(k));this.n=0;this.tell();return true}
 // a = [count, held buttons, jumps so far, slippers so far]
 input(id,a){const m=this.who.get(id);if(!m||m.seat<0||!this.w||!Array.isArray(a)||a.length<4||!a.every(v=>Number.isInteger(v)&&v>=0&&v<32768))return;
  const d=(a[0]-m.at+30000)%30000;if(d>15000)return;m.at=a[0];const p=this.w.p[m.seat],i=this.w.in[m.seat];
  if(!m.first||m.first!==this.w){m.first=this.w;p.j=a[2]%64;p.sj=a[3]%64}
  i.b=a[1]&31;if(a[1]&32&&!(a[1]&3)&&!p.down)p.face=a[1]&64?1:-1; // a quick tap to turn round can fall between two sends
  i.j=a[2]%64;i.s=a[3]%64;p.ack=a[0]%30000;p.age=0}
 tell(){for(const[id,m]of this.who)this.send(id,{t:'who',code:this.code,seats:this.seats(),you:m.seat,on:!!this.w&&this.w.state<2,n:this.who.size})}
 // one tick; every "each" ticks it returns the frame to send round
 tick(each=1){const w=this.w;if(!w)return null;if(w.state>1&&this.done===w)return null;SIM_.step(w);if(w.state>1){this.done=w;const f=SIM_.encode(w);this.tell();return f}return++this.n%each?null:SIM_.encode(w)}
}
return{Room,word,tidy,WORDS,MAX};
})();
if(typeof module!=='undefined')module.exports=ROOM;
