// Hawker Heights: the pixel-art kit. Shapes with hard edges (every fill is whole pixels), a 3-by-5 lettering, the animals
// and an isometric room. Everything draws on the canvas last given to `aim`.
type P2 = [number, number];
let C: CanvasRenderingContext2D;
/** point the kit at a canvas */
export const aim = (c: CanvasRenderingContext2D) => { C = c; };
export const R = (x: number, y: number, w: number, h: number, c: string) => {C.fillStyle=c;C.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
export const poly = (p: P2[], c: string) => {C.fillStyle=c;const ys=p.map(q=>q[1]),a=Math.floor(Math.min(...ys)),b=Math.ceil(Math.max(...ys));
  for(let y=a;y<b;y++){const m=y+.5,xs: number[]=[];p.forEach((q,i)=>{const r=p[(i+1)%p.length];if((q[1]<=m)!==(r[1]<=m))xs.push(q[0]+(m-q[1])*(r[0]-q[0])/(r[1]-q[1]))});
    xs.sort((u,v)=>u-v);for(let i=0;i+1<xs.length;i+=2){const l=Math.round(xs[i]),r=Math.round(xs[i+1]);if(r>l)C.fillRect(l,y,r-l,1)}}};
export const ell = (x: number, y: number, rx: number, ry: number, c: string) => {C.fillStyle=c;for(let j=Math.floor(y-ry);j<=y+ry;j++){const d=(j+.5-y)/ry;if(Math.abs(d)<1){const w=rx*Math.sqrt(1-d*d),l=Math.round(x-w),r=Math.round(x+w);if(r>l)C.fillRect(l,j,r-l,1)}}};
export const line = (x0: number, y0: number, x1: number, y1: number, c: string) => {const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);C.fillStyle=c;for(let i=0;i<=n;i++)C.fillRect(Math.round(x0+(x1-x0)*i/n),Math.round(y0+(y1-y0)*i/n),1,1)};
const F: Record<string, string> = {A:'757:55',B:'656:56',C:'744:47',D:'655:56',E:'746:47',F:'746:44',G:'745:57',H:'557:55',I:'722:27',J:'111:57',K:'556:55',L:'444:47',M:'577:55',N:'655:55',O:'755:57',P:'757:44',Q:'755:71',R:'656:55',S:'742:17',T:'722:22',U:'555:57',V:'555:52',W:'557:75',X:'552:55',Y:'557:22',Z:'712:47','0':'755:57','1':'262:27','2':'712:47','3':'717:17','4':'557:11','5':'746:17','?':'712:02','!':'222:02',' ':'000:00'};
const WD: Record<string, number[]> = {M:[5,17,27,21,17,17],W:[5,17,17,21,21,10],N:[4,9,13,11,9,9],I:[1,1,1,1,1,1]};
const glyph = (ch: string): number[] => WD[ch]||[3,...(F[ch]||F[' ']).replace(':','').split('').map(Number)];
/** how many pixels wide a word is */
export const tw = (s: string) => [...s].reduce((n,ch)=>n+glyph(ch)[0]+1,-1);
// kind: 0 flat, 1 on the right-hand back wall, -1 on the left-hand back wall
export const text = (s: string, x: number, y: number, c: string, kind = 0) => {C.fillStyle=c;let o=0;for(const ch of s){const[w,...rows]=glyph(ch);rows.forEach((row,j)=>{for(let i=0;i<w;i++)if(row>>(w-1-i)&1){const u=o+i;C.fillRect(x+u,y+j+(kind?kind*Math.floor(u/2):0),1,1)}});o+=w+1}};
export const rnd = (s: number) => () => (s=(s*16807)%2147483647)/2147483647;

// ---------- critters ----------
const L='#2b1c2e';
type Fur = { fur: string; sh: string; be: string; ear: string; eye: string; no: string; ft: string; tail?: string; s: number; ln?: string; k?: string };
export type Pose = { f?: boolean | number; back?: number; shut?: number; arm?: string; apron?: string; shirt?: string[]; hat?: string; hc?: string; hd?: string };
const COAT: Record<string, Fur> = {
 dora:{fur:'#fdf8ef',sh:'#e3d5c6',be:'#ffffff',ear:'#f4a99b',eye:'#b3132f',no:'#e8808c',ft:'#f2b7ae',tail:'#fffdf8',s:.9,ln:'#5a3f45'},
 enzo:{fur:'#8089a0',sh:'#5e667d',be:'#dde1ea',ear:'#c9a0a8',eye:'#120e18',no:'#b98792',ft:'#c9aeb4',tail:'#6a7289',s:1.04},
 sand:{fur:'#dcb283',sh:'#b98a5d',be:'#f8e6cc',ear:'#eda895',eye:'#2a1512',no:'#cf7c72',ft:'#eab9a4',tail:'#c99a6c',s:.92},
 ink:{fur:'#4b4654',sh:'#332f3b',be:'#cfc9d3',ear:'#a0808c',eye:'#0b090f',no:'#a87b87',ft:'#a08a92',tail:'#3c3845',s:.92},
 lilac:{fur:'#b9aac4',sh:'#9483a3',be:'#efe8f3',ear:'#e2aeba',eye:'#231529',no:'#c9808e',ft:'#dcb8c0',tail:'#a695b3',s:.92},
 bun:{fur:'#f0d9bd',sh:'#cfae8a',be:'#fff4e4',ear:'#f3aca2',eye:'#3a1c14',no:'#e07f7d',ft:'#e6c6a5',s:.9,k:'rabbit'},
 bun2:{fur:'#a87c5c',sh:'#835b40',be:'#e9cfb4',ear:'#d99586',eye:'#1d0f0a',no:'#d07a70',ft:'#8f6748',s:.9,k:'rabbit'},
 cat:{fur:'#f0a04b',sh:'#c97a2a',be:'#ffe8c8',ear:'#f7b9a0',eye:'#20301a',no:'#d86a5c',ft:'#ffd9a8',s:.92,k:'cat'},
 frog:{fur:'#7fbf4d',sh:'#5a9632',be:'#e2f2b5',ear:'#7fbf4d',eye:'#1c2a10',no:'#5a9632',ft:'#6aad3a',s:.88,k:'frog'},
 bear:{fur:'#8a5a3c',sh:'#69402a',be:'#d9b48c',ear:'#c08a68',eye:'#1a0e08',no:'#2b1710',ft:'#69402a',s:1.02,k:'bear'},
 dora2:{fur:'#ffe3cf',sh:'#e6bfa4',be:'#fff6ee',ear:'#f59f8f',eye:'#3a1520',no:'#e07a7a',ft:'#f2b7a4',tail:'#ffeadb',s:.9,ln:'#5a3f45'},
 enzo2:{fur:'#5d6b86',sh:'#434e66',be:'#c9d2e2',ear:'#b58c98',eye:'#0d0b14',no:'#a87b87',ft:'#a9939c',tail:'#4c5872',s:.98},
 cat2:{fur:'#e9e2d6',sh:'#c9bfae',be:'#ffffff',ear:'#f3b3a6',eye:'#1f5a6a',no:'#d86a5c',ft:'#fff6ea',s:.96,k:'cat'},
 bear2:{fur:'#c79a6a',sh:'#a37848',be:'#f3dfbf',ear:'#e0a98a',eye:'#23140c',no:'#4a2a20',ft:'#a37848',s:.96,k:'bear'},
 mole:{fur:'#5b5470',sh:'#443e57',be:'#b9b2c8',ear:'#5b5470',eye:'#0e0b14',no:'#f08a9a',ft:'#f0a6ac',s:.94,k:'mole'}};
const cache: Record<string, HTMLCanvasElement> = {};
const GW=28,GH=31;
// o: arm 'up'|'side'|'', back, f (bob frame), shirt, hat, top(g) for extras
export const critter = (id: string, o: Pose = {}): HTMLCanvasElement => {
 const key=id+JSON.stringify(o);if(cache[key])return cache[key];
 const k=COAT[id],g: (string | number)[]=Array(GW*GH).fill(0),tail=k.tail||k.fur,s=k.s,T=k.k||'chin',cx=12.5,by=29,dy=o.f?1:0;
 const S=(x: number,y: number,c: string)=>{x=Math.round(x);y=Math.round(y);if(x>=0&&y>=0&&x<GW&&y<GH)g[y*GW+x]=c};
 const G=(x: number,y: number)=>g[y*GW+x];
 const X=(x: number)=>cx+(x-cx)*s,Y=(y: number)=>by-(28-y)*s;
 const E=(x: number,y: number,rx: number,ry: number,c: string | ((i: number, j: number) => string))=>{x=X(x);y=Y(y);rx*=s;ry*=s;for(let j=0;j<GH;j++)for(let i=0;i<GW;i++)if(((i+.5-x)/rx)**2+((j+.5-y)/ry)**2<1)g[j*GW+i]=typeof c==='function'?c(i,j):c};
 const head=12.4+dy;
 if(T==='chin'&&!o.back){E(20.6,23,3.2,3.8,tail);E(22,18.6,2.6,3.6,tail);E(20.8,22.6,1.4,2.2,k.sh)}
 // ears
 const inn=o.back?k.sh:k.ear;
 if(T==='chin')for(const e of[6.4,18.6]){E(e,head-6.2,4.2,4.8,k.fur);E(e,head-5.8,2.5,3.2,inn)}
 if(T==='rabbit')for(const e of[9.2,15.8]){E(e,head-7.6,2,5.6,k.fur);E(e,head-7.4,1,3.8,inn)}
 if(T==='bear')for(const e of[6.8,18.2]){E(e,head-4.8,2.6,2.6,k.fur);E(e,head-4.6,1.3,1.4,inn)}
 if(T==='cat')for(const[e,d]of[[7.2,-1],[17.8,1]])for(let j=0;j<6;j++)for(let i=-3;i<=3;i++)if(Math.abs(i)<=j*.62+.3)S(X(e)+i-.5+d*(5-j)*.2,Y(head-9)+j,Math.abs(i)<1&&j>2?inn:k.fur);
 if(T==='frog')for(const e of[8,17]){E(e,head-5,2.8,2.8,k.fur)}
 // body then head
 const shade=(i: number,j: number)=>((i+.5-X(11))/(7.4*s))**2+((j+.5-Y(21))/(6*s))**2>1?k.sh:k.fur;
 E(12.5,22+dy*.5,7.7,6.2,shade);
 if(!o.back)E(12.5,23.4,4.6,4.4,k.be);
 if(o.shirt){for(let j=Math.round(Y(17.5));j<Y(25.6);j++)for(let i=0;i<GW;i++){const c=G(i,j);if(c&&c!==tail&&i>X(4.4)&&i<X(20.4))g[j*GW+i]=i>X(17)?o.shirt[1]:o.shirt[0]}}
 E(12.5,head,8.2,6.6,(i: number,j: number)=>((i+.5-X(11.4))/(8*s))**2+((j+.5-Y(head-.8))/(6.4*s))**2>1?k.sh:k.fur);
 // feet
 if(!o.back){E(8.6,27.3,2.6,1.4,k.ft);E(16.4,27.3,2.6,1.4,k.ft)}
 else if(T==='chin'){E(12.5,22.5,3.4,5.4,tail);E(13.4,23,1.4,3.6,k.sh)}
 // arms
 const arm=o.shirt?o.shirt[1]:k.sh;
 if(o.arm==='up')for(const[a,d]of[[4.4,-1],[20.6,1]]){E(a,17.4+dy,1.7,3.6,o.shirt?o.shirt[0]:k.fur);E(a+d*.4,14+dy,1.5,1.5,k.ft)}
 else if(o.arm==='side'){E(19.4,19+dy,3,1.6,arm);E(22,18.4+dy,1.5,1.5,k.ft);E(6.4,21,1.4,2.4,arm)}
 else if(!o.back){E(6.6,21+dy,1.4,2.6,arm);E(18.4,21+dy,1.4,2.6,arm);E(7,23+dy,1.2,1,k.ft);E(18,23+dy,1.2,1,k.ft)}
 if(!o.back){
  E(12.5,head+2.8,T==='mole'?3:4,2.7,k.be);
  const ey=Math.round(Y(head-.6)),lx=Math.round(X(T==='frog'?7.4:8.4)-.5),rx=Math.round(X(T==='frog'?17.4:16.6)-1.5),fy=T==='frog'?ey-4:ey;
  if(o.shut){for(const e of[lx,rx]){S(e-1,fy+1,k.eye);S(e,fy,k.eye);S(e+1,fy,k.eye);S(e+2,fy+1,k.eye)}}
  else for(const e of[lx,rx]){for(let j=0;j<3;j++)for(let i=0;i<2;i++)S(e+i,fy+j-1,k.eye);S(e,fy-1,'#fff')}
  const nx=Math.round(X(12.5));S(nx-1,ey+2,k.no);S(nx,ey+2,k.no);if(T==='mole'){S(nx-1,ey+3,k.no);S(nx,ey+3,k.no);S(nx+1,ey+2,k.no);S(nx-2,ey+2,k.no)}
  S(nx-1,ey+4,k.sh);S(nx,ey+4,k.sh);
  const bl=id==='dora'?'#fbc9c6':id==='enzo'?'#a898ab':k.ear;S(lx-2,ey+2,bl);S(lx-1,ey+2,bl);S(rx+2,ey+2,bl);S(rx+3,ey+2,bl);
 }
 if(o.apron&&!o.back)for(let j=Math.round(Y(19));j<Y(26);j++)for(let i=Math.round(X(8));i<X(17);i++)if(G(i,j))g[j*GW+i]=o.apron;
 const hy=Math.round(Y(head-6.2)),hc=Math.round(cx);
 const row=(y: number,a: number,b: number,c: string)=>{for(let i=a;i<=b;i++)S(i,y,c)};
 if(o.hat==='cap'&&o.hc&&o.hd){row(hy-1,hc-3,hc+2,o.hc);row(hy,hc-5,hc+4,o.hc);row(hy+1,hc-5,hc+4,o.hc);row(hy+2,hc-5,hc+8,o.hd)}
 // outline
 const c=document.createElement('canvas');c.width=GW;c.height=GH;const q=c.getContext('2d')!,ln=k.ln||L;
 for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){let v=g[y*GW+x];if(!v){if((x&&G(x-1,y))||(x<GW-1&&G(x+1,y))||(y&&G(x,y-1))||(y<GH-1&&G(x,y+1)))v=ln;else continue}q.fillStyle=String(v);q.fillRect(x,y,1,1)}
 return cache[key]=c};
// feet at (x,y)
export const put = (id: string, x: number, y: number, o: Pose = {}, flip = false) => {const s=critter(id,o);x=Math.round(x-13);y=Math.round(y-GH+1);if(flip){C.save();C.translate(x+26,y);C.scale(-1,1);C.drawImage(s,0,0);C.restore()}else C.drawImage(s,x,y)};
export const shadow = (x: number, y: number, c: string) => ell(x,y,8,2.4,c);

// ---------- isometric room ----------
export const iso = (ox: number, oy: number, w = 10, h = 5) => {
 const p=(x: number,y: number,z=0): P2=>[ox+(x-y)*w,oy+(x+y)*h-z];
 const I={p,
  tile:(x: number,y: number,a: number,b: number,c: string,z=0)=>poly([p(x,y,z),p(x+a,y,z),p(x+a,y+b,z),p(x,y+b,z)],c),
  box:(x: number,y: number,z: number,a: number,b: number,t: number,[top,le,ri]: string[],ed?: string)=>{poly([p(x,y+b,z+t),p(x+a,y+b,z+t),p(x+a,y+b,z),p(x,y+b,z)],le);poly([p(x+a,y+b,z+t),p(x+a,y,z+t),p(x+a,y,z),p(x+a,y+b,z)],ri);poly([p(x,y,z+t),p(x+a,y,z+t),p(x+a,y+b,z+t),p(x,y+b,z+t)],top);
   if(ed){const m=p(x+a,y+b,z+t);line(...p(x,y+b,z+t),...m,ed);line(...m,...p(x+a,y,z+t),ed)}},
  // decals: right-hand back wall (along x at y=0), left-hand back wall (along y at x=0)
  wr:(x0: number,x1: number,z0: number,z1: number,c: string,y=0)=>poly([p(x0,y,z1),p(x1,y,z1),p(x1,y,z0),p(x0,y,z0)],c),
  wl:(y0: number,y1: number,z0: number,z1: number,c: string,x=0)=>poly([p(x,y0,z1),p(x,y1,z1),p(x,y1,z0),p(x,y0,z0)],c),
  tr:(s: string,x: number,z: number,c: string,y=0)=>{const q=p(x,y,z);text(s,Math.round(q[0]),Math.round(q[1]),c,1)},
  tl:(s: string,y: number,z: number,c: string,x=0)=>{const q=p(x,y,z);text(s,Math.round(q[0]),Math.round(q[1]),c,-1)}};
 return I};
// scene helpers
export const sorted = (a: [number, () => void][]) => a.sort((u,v)=>u[0]-v[0]).forEach(q=>q[1]());
export const plant = (x: number, y: number, pot='#b5532f')=>{ell(x,y-13,6,5,'#2f7a45');ell(x-4,y-9,4,4,'#3f9655');ell(x+4,y-10,4,4,'#2a6b3c');ell(x-1,y-16,3,3,'#5bb56c');R(x-4,y-6,8,6,pot);R(x-5,y-7,10,2,'#d8744b')};

// ---------- small icons ----------
export const IC: Record<string, string> = {
 fan:'...##....|...###...|....##.##|.##.#.###|####.####|###.#.##.|##.##....|...###...|....##...',
 snd:'....#....|...##..#.|.####...#|#####.#.#|#####.#.#|#####.#.#|.####...#|...##..#.|....#....',
 coin:'..#####..|.#######.|###.#.###|##.######|###...###|######.##|###.#.###|.#######.|..#####..',
 heart:'.........|.##...##.|####.####|#########|#########|.#######.|..#####..|...###...|....#....',
 star:'....#....|....#....|...###...|#########|.#######.|..#####..|..#####..|.##...##.|.#.....#.',
 book:'.........|###...###|####.####|####.####|####.####|####.####|####.####|.###.###.|....#....',
 shop:'.#######.|#########|#.##.##.#|#########|.#.....#.|.#.###.#.|.#.###.#.|.#.###.#.|.#######.'};
