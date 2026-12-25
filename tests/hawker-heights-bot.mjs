// Hawker Heights bots: whole games to check the balance. smart: arranges stalls for sets. plain: rents whatever is next, never moves or trains well.
// Run after compiling the engine into .checks/ (see package.json). A careful player should reach five stars in about 22
// days and a careless one should still get there. Rerun it after changing any price, rate or star threshold.
import assert from 'node:assert/strict';
import * as H from '../.checks/hawker-heights-game.js';
function play(seed,kind,max=70){const s=H.fresh(seed),R=(()=>{let x=seed*7+3;return()=>(x=(x*16807)%2147483647)/2147483647})();const marks={},wing=[];let star=1,days=[];
 while(s.day<=max&&!(s.star>=5)){
  const slots=()=>H.chain(s);
  const saving=()=>kind==='smart'&&s.star>=4&&!s.wide; // the careful player puts money by for the second wing
  for(let guard=0;guard<40;guard++){let did=false;
   if(!H.act.expand(s)){wing.push(s.day);did=true}
   const empty=slots().filter(k=>!s.slots[k]),have=H.open(s).map(q=>q.k),can=Object.keys(H.STALLS).filter(k=>H.STALLS[k].star<=s.star&&!have.includes(k));
   if(empty.length&&can.length){
    if(kind==='smart'){let b=null,bv=-1;for(const e of empty)for(const k of can){const i=slots().indexOf(e),nb=[slots()[i-1],slots()[i+1]].map(x=>x&&s.slots[x]).filter(Boolean);let v=H.STALLS[k].price;for(const n of nb)v+=H.findSet(k,n.k)?8:H.clash(k,n.k)?-6:0;if(H.STALLS[k].rent<=s.cash&&v>bv){bv=v;b=[e,k]}}if(b&&!H.act.rent(s,...b))did=true}
    else{const k=can[Math.floor(R()*can.length)],e=empty[Math.floor(R()*empty.length)];if(!H.act.rent(s,e,k))did=true}}
   // replace a weak stall once everything is full
   if(kind==='smart'&&!saving()&&!empty.length&&can.length){const worst=slots().map(k=>[k,H.STALLS[s.slots[k].k].price*s.slots[k].lv]).sort((a,b)=>a[1]-b[1])[0],bk=can.filter(k=>H.STALLS[k].rent*1.5<=s.cash&&H.STALLS[k].price>H.STALLS[s.slots[worst[0]].k].price*1.8)[0];if(bk){H.act.stow(s,worst[0]);H.act.rent(s,worst[0],bk);did=true}}
   if(kind==='smart'){// swap when it makes a better row
    const cur=slots().map(k=>s.slots[k]&&s.slots[k].k),val=r=>{let v=0;for(let i=0;i+1<r.length;i++)if(r[i]&&r[i+1])v+=H.findSet(r[i],r[i+1])?1:H.clash(r[i],r[i+1])?-1:0;return v};let b=null,bv=val(cur);for(let i=0;i<cur.length;i++)for(let j=i+1;j<cur.length;j++){const r=[...cur];[r[i],r[j]]=[r[j],r[i]];if(val(r)>bv){bv=val(r);b=[slots()[i],slots()[j]]}}if(b&&s.cash>200&&!H.act.swap(s,...b))did=true}
   if(s.fac.tables<Math.min(H.FACS.tables.max(s),H.open(s).length)&&!H.act.build(s,'tables'))did=true;
   const ups=slots().filter(k=>s.slots[k]&&s.slots[k].lv<5).sort((a,b)=>H.upCost(s.slots[a])-H.upCost(s.slots[b]));if(ups[0]&&!saving()&&s.cash>H.upCost(s.slots[ups[0]])*(empty.length?1.8:1.1)&&!H.act.up(s,ups[0]))did=true;
   if(s.cash>900&&!saving())for(const f of['fans','trays','lights'])if(!H.act.build(s,f))did=true;
   if(kind==='smart'||R()<.3){const q=slots().filter(k=>s.slots[k]).sort((a,b)=>s.slots[a].trained-s.slots[b].trained)[0],z=s.slots[q],sk=['taste','speed','charm'].sort((a,b)=>z[a]-z[b])[0];if(!H.act.train(s,q,sk))did=true}
   if(kind==='smart'&&s.helper.trained<H.open(s).length){const sk=['arms','legs','hands'].sort((a,b)=>s.helper[a]-s.helper[b])[0];if(!H.act.teach(s,sk))did=true}
   if(!did)break}
  H.act.start(s);let n=0;while(s.phase==='open'){H.step(s);if(++n>3000)throw Error('stuck day '+s.day+JSON.stringify(s.folk))}
  if(!H.load(JSON.stringify(s)))throw Error('save');
  days.push([s.today.cash,s.today.served,s.today.lost,s.today.away,n/10]);
  if(s.contest){const k=slots().filter(k=>s.slots[k]&&H.STALLS[s.slots[k].k].cat===s.contest.theme).sort((a,b)=>H.score(s,s.slots[b])-H.score(s,s.slots[a]))[0];if(k)H.act.enter(s,k);else H.act.skip(s)}
  while(star<s.star)marks[++star]=s.day;H.act.next(s)}
 return{marks,wing,days,s}}
const med = (a) => a.sort((x, y) => x - y)[a.length >> 1], five = {}; let built = 0;
for (const kind of ['smart', 'plain']) {
  const rs = []; for (let i = 1; i <= 24; i++) rs.push(play(i, kind));
  five[kind] = rs.map((r) => r.marks[5] ?? 99); if (kind === 'smart') built = rs.filter((r) => r.wing[1]).length;
  console.log(`hawker heights ${kind}: ` + [2, 3, 4, 5].map((k) => { const d = rs.map((r) => r.marks[k] ?? 99); return `${k} stars on day ${med([...d])} (${Math.min(...d)}-${Math.max(...d)})`; }).join(', ') + `; ${med(rs.map((r) => H.nsets(r.s)))} sets, ${med(rs.map((r) => r.s.wins))} contest wins`);
}
assert.ok(Math.max(...five.smart) <= 30, 'a careful player always gets five stars by day 30');
assert.ok(med([...five.smart]) >= 16, 'five stars is not handed over in the first fortnight');
assert.ok(built >= 20, 'saving for the second wing before the fifth star is within reach');
assert.ok(Math.max(...five.plain) <= 50, 'a careless player still gets there');
assert.ok(med([...five.plain]) >= med([...five.smart]) + 4, 'arranging neighbours and training is worth doing');
