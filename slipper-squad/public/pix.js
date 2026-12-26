// Pixel engine: everything is drawn into plain colour buffers, so the page and the checks show the same picture.
const PX=(()=>{
const cc={};
const col=h=>{if(typeof h==='number')return h;let v=cc[h];if(v===undefined){const n=parseInt(h.length===4?h[1]+h[1]+h[2]+h[2]+h[3]+h[3]:h.slice(1),16);v=cc[h]=(0xff000000|(n&255)<<16|(n>>8&255)<<8|n>>16)>>>0}return v};
const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16-.5);
const mix=(a,b,t)=>{const f=s=>Math.round((a>>>s&255)+((b>>>s&255)-(a>>>s&255))*t);return(0xff000000|f(16)<<16|f(8)<<8|f(0))>>>0};
const rnd=s=>()=>(s=(s*16807)%2147483647)/2147483647;
class Buf{
 constructor(w,h){this.w=w;this.h=h;this.d=new Uint32Array(w*h)}
 p(x,y,c){x|=0;y|=0;if(x>=0&&y>=0&&x<this.w&&y<this.h)this.d[y*this.w+x]=col(c);return this}
 g(x,y){return x>=0&&y>=0&&x<this.w&&y<this.h?this.d[y*this.w+x]:0}
 rect(x,y,w,h,c){c=col(c);x=Math.round(x);y=Math.round(y);w=Math.round(w);h=Math.round(h);for(let j=Math.max(0,y);j<Math.min(this.h,y+h);j++)for(let i=Math.max(0,x);i<Math.min(this.w,x+w);i++)this.d[j*this.w+i]=c;return this}
 // vertical gradient through a list of colours, dithered
 grad(x,y,w,h,cs){cs=cs.map(col);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const X=x+i,Y=y+j,v=j/h*(cs.length-1)+BAY[(Y&3)*4+(X&3)]*.9;this.p(X,Y,cs[Math.max(0,Math.min(cs.length-1,Math.round(v)))])}return this}
 a(x,y,c,t){const o=this.g(x|0,y|0);if(o)this.p(x,y,mix(o,col(c),t))}
 arect(x,y,w,h,c,t){for(let j=0;j<h;j++)for(let i=0;i<w;i++)this.a(x+i,y+j,c,t);return this}
 aell(x,y,rx,ry,c,t){for(let j=Math.floor(y-ry);j<=y+ry;j++)for(let i=Math.floor(x-rx);i<=x+rx;i++)if(((i+.5-x)/rx)**2+((j+.5-y)/ry)**2<1)this.a(i,j,c,t);return this}
 ell(x,y,rx,ry,c){c=col(c);for(let j=Math.floor(y-ry);j<=y+ry;j++)for(let i=Math.floor(x-rx);i<=x+rx;i++)if(((i+.5-x)/rx)**2+((j+.5-y)/ry)**2<1)this.p(i,j,c);return this}
 poly(P,c){c=col(c);const ys=P.map(q=>q[1]);for(let y=Math.floor(Math.min(...ys));y<Math.ceil(Math.max(...ys));y++){const m=y+.5,xs=[];P.forEach((q,i)=>{const r=P[(i+1)%P.length];if((q[1]<=m)!==(r[1]<=m))xs.push(q[0]+(m-q[1])*(r[0]-q[0])/(r[1]-q[1]))});xs.sort((u,v)=>u-v);for(let i=0;i+1<xs.length;i+=2)for(let x=Math.round(xs[i]);x<Math.round(xs[i+1]);x++)this.p(x,y,c)}return this}
 line(x0,y0,x1,y1,c){const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);for(let i=0;i<=n;i++)this.p(Math.round(x0+(x1-x0)*i/n),Math.round(y0+(y1-y0)*i/n),c);return this}
 tone(x,y,l,R){const n=R.length;return R[Math.max(0,Math.min(n-1,Math.floor(l*n+BAY[(y&3)*4+(x&3)]*.55)))]}
 // shaded ball and shaded tapered limb, lit from the upper left
 ball(x,y,rx,ry,R,k=0){for(let j=Math.floor(y-ry);j<=y+ry;j++)for(let i=Math.floor(x-rx);i<=x+rx;i++){const u=(i+.5-x)/rx,v=(j+.5-y)/ry,q=u*u+v*v;if(q<1){const l=-u*.45-v*.62+Math.sqrt(1-q)*.62;this.p(i,j,this.tone(i,j,l*.62+.36+k,R))}}return this}
 cap(x0,y0,x1,y1,r0,r1,R,k=0){const dx=x1-x0,dy=y1-y0,L=dx*dx+dy*dy||1e-6,m=Math.max(r0,r1)+1;for(let j=Math.floor(Math.min(y0,y1)-m);j<=Math.max(y0,y1)+m;j++)for(let i=Math.floor(Math.min(x0,x1)-m);i<=Math.max(x0,x1)+m;i++){const px=i+.5,py=j+.5,t=Math.max(0,Math.min(1,((px-x0)*dx+(py-y0)*dy)/L)),r=r0+(r1-r0)*t,u=(px-x0-dx*t)/r,v=(py-y0-dy*t)/r,q=u*u+v*v;if(q<1){const l=-u*.45-v*.62+Math.sqrt(1-q)*.62;this.p(i,j,this.tone(i,j,l*.62+.36+k,R))}}return this}
 // box with a lit top and left and a shaded right and foot
 slab(x,y,w,h,R){const n=R.length;this.rect(x,y,w,h,R[n>>1]);this.rect(x,y,w,1,R[n-1]).rect(x,y,1,h,R[n-1]).rect(x+w-Math.max(1,w*.2|0),y+1,Math.max(1,w*.2|0),h-1,R[(n>>1)-1]).rect(x,y+h-Math.max(1,h*.15|0),w,Math.max(1,h*.15|0),R[0]);return this}
 outline(c){c=col(c);const s=this.d.slice(),w=this.w,h=this.h;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!s[i]&&((x&&s[i-1])||(x<w-1&&s[i+1])||(y&&s[i-w])||(y<h-1&&s[i+w])))this.d[i]=c}return this}
 blit(b,x,y,o={}){x=Math.round(x);y=Math.round(y);const t=o.tint&&col(o.tint),k=o.k??1;for(let j=0;j<b.h;j++){const Y=y+j;if(Y<0||Y>=this.h)continue;for(let i=0;i<b.w;i++){const X=x+i;if(X<0||X>=this.w)continue;let c=b.d[j*b.w+(o.flip?b.w-1-i:i)];if(c){if(t)c=mix(c,t,k);this.d[Y*this.w+X]=c}}}return this}
 text(s,x,y,c,sh){if(sh)this.text(s,x+1,y+1,sh);for(const ch of s.toUpperCase()){const g=F[ch]||F[' '];for(let j=0;j<7;j++)for(let i=0;i<5;i++)if(g[j]>>(4-i)&1)this.p(x+i,y+j,c);x+=ch==='I'||ch==='1'?5:ch===' '?4:6}return x}
 copy(b){this.d.set(b.d);return this}
}
const F={};
('A:e,11,11,1f,11,11,11 B:1e,11,11,1e,11,11,1e C:e,11,10,10,10,11,e D:1e,11,11,11,11,11,1e E:1f,10,10,1e,10,10,1f F:1f,10,10,1e,10,10,10 G:e,11,10,17,11,11,e H:11,11,11,1f,11,11,11 I:e,4,4,4,4,4,e J:7,2,2,2,2,12,c K:11,12,14,18,14,12,11 L:10,10,10,10,10,10,1f M:11,1b,15,15,11,11,11 N:11,19,19,15,13,13,11 O:e,11,11,11,11,11,e P:1e,11,11,1e,10,10,10 Q:e,11,11,11,15,12,d R:1e,11,11,1e,14,12,11 S:f,10,10,e,1,1,1e T:1f,4,4,4,4,4,4 U:11,11,11,11,11,11,e V:11,11,11,11,a,a,4 W:11,11,11,15,15,1b,11 X:11,11,a,4,a,11,11 Y:11,11,a,4,4,4,4 Z:1f,1,2,4,8,10,1f 0:e,11,13,15,19,11,e 1:4,c,4,4,4,4,e 2:e,11,1,6,8,10,1f 3:1f,2,4,2,1,11,e 4:2,6,a,12,1f,2,2 5:1f,10,1e,1,1,11,e 6:6,8,10,1e,11,11,e 7:1f,1,2,4,8,8,8 8:e,11,11,e,11,11,e 9:e,11,11,f,1,2,c !:4,4,4,4,4,0,4 %:18,19,2,4,8,13,3 -:0,0,0,1f,0,0,0 +:0,4,4,1f,4,4,0').split(' ').forEach(e=>{const i=e.indexOf(':',1)<0?1:e.indexOf(':',1);F[e.slice(0,i)]=e.slice(i+1).split(',').map(v=>parseInt(v,16))});F[' ']=[0,0,0,0,0,0,0];
// doubles a picture and rounds its corners
const x2=b=>{const o=new Buf(b.w*2,b.h*2);for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++){const e=b.g(x,y),B=b.g(x,y-1),D=b.g(x-1,y),Fq=b.g(x+1,y),H=b.g(x,y+1);let q=[e,e,e,e];if(B!==H&&D!==Fq)q=[D===B?D:e,B===Fq?Fq:e,D===H?D:e,H===Fq?Fq:e];o.d[y*2*o.w+x*2]=q[0];o.d[y*2*o.w+x*2+1]=q[1];o.d[(y*2+1)*o.w+x*2]=q[2];o.d[(y*2+1)*o.w+x*2+1]=q[3]}return o};
return{Buf,col,mix,rnd,x2};
})();
if(typeof module!=='undefined')module.exports=PX;
