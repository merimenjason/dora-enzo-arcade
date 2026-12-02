// Lapis: drawing only. Three.js, one hand-written jelly shader: a softbox reflected as a real rectangle, light marched a few
// steps through the slab for the glow and for the coloured pools on the leaf, Codex emboss patterns and bubbles, a wobble and
// a curl worked out per vertex. No real refraction and no second render pass, so a plain laptop keeps 60 frames a second.
import * as T from 'three';
import { COCONUT, UNKNOWN, neighbours, type Board } from './lapis-game';

export const TH = 0.39;
const art = (n: string) => `/art/lapis/${n}`;
/** rose, pandan, egg yellow, pea-flower blue, coconut, red */
export const INK = ['#f2468f', '#2fae3c', '#ffc21c', '#2b57e6', '#f6efe0', '#d3121d'];
const PAL = [[0.84, 0.115, 0.27], [0.075, 0.30, 0.02], [0.93, 0.50, 0.03], [0.02, 0.05, 0.50], [0.84, 0.78, 0.64], [0.56, 0.006, 0.010]];
export type Show = { board: Board; skip?: Set<number> };
type Geo = { t: number[]; p: number[]; n: number[]; a: number[]; b: number[]; s: number[]; cells: number[] };
const CUTS = [0, 0.02, 0.055, 0.11, 0.2, 0.36, 0.5, 0.64, 0.8, 0.89, 0.945, 0.98, 1];

const COMMON = /* glsl */ `
uniform float uT; uniform vec4 uImp[4]; uniform vec2 uSize;
vec2 warp(vec3 p){ return vec2(sin(p.z*2.3+p.y*1.9+0.7)+0.55*sin(p.z*5.1-p.x*1.3+p.y*3.1), sin(p.x*2.1-p.y*1.7+2.1)+0.55*sin(p.x*4.7+p.z*1.6+p.y*2.6))*0.027; }
vec3 wobble(vec3 p){ float h = p.y; vec3 o = vec3(0.); for (int i=0;i<4;i++){ float t = uT - uImp[i].z; if (t<0.||t>3.) continue; vec2 d = p.xz - uImp[i].xy; float r = length(d); float late = max(0., t - r*0.07); float w = sin(late*17.)*exp(-late*2.9)*uImp[i].w; vec2 q = r>0.01 ? d/r : vec2(0.); o.xz += q*w*h*0.11/(0.6+r*0.35); o.y -= w*h*0.075/(0.5+r*r*0.5); o.x += w*h*0.03; } o.x += sin(uT*1.3+p.z*0.5)*h*0.0035; return p+o; }`;
const VERT = /* glsl */ `
attribute vec3 aTint; varying vec3 vTint; attribute vec4 aInfo; attribute vec4 aEdge; attribute vec4 aMore;
varying vec4 vInfo; varying vec4 vEdge; varying vec4 vMore; varying vec3 vP, vN, vW; varying float vFold;
uniform float uMirror, uPeel, uLen, uR, uThick, uSnap, uFly, uTwist; uniform vec2 uDir, uOrg; uniform vec3 uMid, uTo; uniform float uIsPeel;
${COMMON}
void main(){
  vTint=aTint; vInfo=aInfo; vEdge=aEdge; vMore=aMore; vec3 p=position, n=normal; vFold=0.; p.xz+=warp(p); p.y+=(sin(p.x*1.7+p.z*0.8)+sin(p.z*2.1-p.x*0.6+1.3))*0.011*step(0.05,p.y);
  if(uIsPeel>0.5){
    float t = p.y - aMore.z, s = dot(p.xz-uOrg,uDir), f = uPeel, base = mix(aMore.z, uMid.y - uThick*0.5, smoothstep(0.,1.2,f-s));
    if(s<f){ float a=(f-s)/uR; float rho=uR+(uThick-t), side = dot(p.xz-uOrg, vec2(-uDir.y,uDir.x)); float lim = 3.1415926+0.9; float c=min(a,lim);
      float ns=f-rho*sin(c), ny=base+uThick+uR-rho*cos(c); if(a>lim){ float e=(a-lim)*uR; ns-=cos(lim)*e; ny+=sin(lim)*e*0.0+e*0.55; }
      vec2 xz=uOrg+uDir*ns+vec2(-uDir.y,uDir.x)*side*(1.-0.10*smoothstep(0.,3.,a)); p=vec3(xz.x,ny+0.04*sin(uT*21.+side*3.)*smoothstep(0.,2.,a),xz.y);
      float nd=dot(n.xz,uDir); vec2 nr=n.xz-uDir*nd; float nx=nd*cos(c)+n.y*sin(c), nz=n.y*cos(c)-nd*sin(c); n=normalize(vec3(nr.x+uDir.x*nx,nz,nr.y+uDir.y*nx)); vFold=smoothstep(0.1,1.2,c); }
    if(uFly>0.){ vec3 d=p-uMid; float k=uFly; float cs=cos(uTwist*k), sn=sin(uTwist*k); d=vec3(d.x*cs-d.y*sn,d.x*sn+d.y*cs,d.z); d*= (1.-0.86*k)*(1.+0.16*sin(uT*30.)*(1.-k)*vec3(1.,-1.,1.)); vec3 c=mix(uMid,uTo,k*k*(3.-2.*k)); c.y+=sin(k*3.1416)*2.2; p=c+d; }
  } else { p=wobble(p); }
  vP=p; vN=n; if(uMirror>0.5){ p.y=-p.y; }
  vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const LIGHT = /* glsl */ `
uniform sampler2D uH; uniform vec3 uL; uniform mat3 uInvRot;
float hAt(vec2 xz){ vec2 c=xz+uSize*0.5; if(c.x<0.||c.y<0.||c.x>=uSize.x||c.y>=uSize.y) return 0.; return texelFetch(uH,ivec2(c),0).r*255.*${TH.toFixed(3)}; }`;
const FRAG = /* glsl */ `
precision highp float; varying vec3 vTint; varying vec4 vInfo; varying vec4 vEdge; varying vec4 vMore; varying vec3 vP, vN, vW; varying float vFold;
uniform sampler2D uEmb, uBub, uD; uniform vec3 uPal[6]; uniform vec3 uCam; uniform float uMirror, uIsPeel; uniform mat3 uRot; ${COMMON} ${LIGHT}
vec2 atlas(vec2 uv,float c){ vec2 f=fract(uv); f=clamp(f,0.006,0.994); return vec2((mod(c,3.)+f.x)/3., 1.-(floor(c/3.)+1.-f.y)/2.); }
float emb(vec2 uv,float c){ return texture2D(uEmb,atlas(uv,c)).r; }
float box(vec3 p, vec3 r, vec3 c, vec2 hs, float soft){ if(r.y<0.03) return 0.; float t=(c.y-p.y)/r.y; vec2 q=(p+r*t-c).xz; vec2 e=smoothstep(hs+soft,hs-soft,abs(q)); return e.x*e.y; }
void main(){
  float col=floor(vInfo.x+0.5), side=vInfo.z; vec3 base=uPal[int(col)]; bool top=side<0.5; vec2 uv=top? vP.xz : vMore.xy; vec4 D=vec4(0.); int ci=int(vInfo.y+0.5); if(uIsPeel<0.5){ D=texelFetch(uD,ivec2(ci%int(uSize.x),ci/int(uSize.x)),0)*255.; }
  // the mould pattern, pressed into the jelly
  vec2 eu = top? uv*0.62 : vec2(uv.x*0.9,(uv.y/${TH.toFixed(3)})*0.5+0.02); float e0=emb(eu,col), d=0.016; float ex=emb(eu+vec2(d,0.),col)-e0, ey=emb(eu+vec2(0.,d),col)-e0; vec2 sf=fract(eu); ex*=step(sf.x,1.-d); ey*=step(sf.y,1.-d);
  vec3 N=normalize(vN), Tn= top? vec3(1.,0.,0.) : normalize(vec3(-N.z,0.,N.x)), Bn= top? vec3(0.,0.,1.) : vec3(0.,1.,0.);
  float bub=texture2D(uBub,uv*0.31+vec2(col*0.17)).r-0.49, bx=texture2D(uBub,uv*0.31+vec2(col*0.17+0.0012,0.)).r-0.49;
  vec3 rip=vec3(sin(uv.x*4.3+sin(uv.y*3.1)*1.2)+0.6*sin(uv.y*9.7+uv.x*6.1),0.,cos(uv.y*3.9+sin(uv.x*2.7)*1.3)+0.6*sin(uv.x*10.3-uv.y*5.3));
  N=normalize(N-Tn*(ex*(top?0.62:0.2)+(bx-bub)*1.4)-Bn*(ey*(top?0.62:0.2))+(top?0.030:0.05)*rip);
  vec3 Nw=uRot*N, V=normalize(uCam-vW), R=reflect(-V,Nw); float nv=clamp(dot(Nw,V),0.,1.), fr=pow(1.-nv,4.);
  // light marched back through the slab: thin corners glow, deep middles go rich
  float th=0.; vec3 l=uInvRot*uL; if(uIsPeel<0.5){ vec3 q=vP-N*0.02; for(int i=0;i<9;i++){ q+=l*0.24; float h=hAt(q.xz); th+=0.24*smoothstep(0.,0.24,h-q.y); } }
  float glow=exp(-th*0.75), wrap=0.5+0.5*dot(Nw,uL);
  // what a colour becomes as the light goes further through it: thin is pale and bright, thick is dark and saturated
  vec3 thin=mix(base,vec3(1.),0.05), dense=base*(0.10+0.62*base/(max(base.r,max(base.g,base.b)))); if(col>3.5&&col<4.5) dense=vec3(0.50,0.40,0.28); if(col>1.5&&col<2.5) dense=vec3(0.84,0.44,0.012); if(col<0.5) dense=vec3(0.42,0.012,0.085);
  float ed=min(min(vEdge.x,vEdge.y),min(vEdge.z,vEdge.w)); vec3 c;
  if(top){
    vec3 q0=uInvRot*(-V), rf0=refract(q0,vec3(0.,1.,0.),0.74); vec2 po=rf0.xz/max(0.3,-rf0.y); float f0=0.; for(int k=0;k<5;k++){ float a=float(k)*1.2566; f0+=emb((uv+po*0.30+vec2(cos(a),sin(a))*0.03)*0.62,col); } f0=f0*0.2-0.5;
    // how near a lit edge this is, looking down into the sheet, so the core is dark and the edges bleed light
    float e2=min(ed,2.); float bleed=exp(-e2*4.6), halo=exp(-e2*1.9); float cloud=texture2D(uBub,(uv+po*0.5)*0.045+col*0.21).r*0.5+0.25*sin(uv.x*1.3+uv.y*0.9+col)+0.5;
    float depth=clamp(0.95-0.62*halo-0.42*glow+0.22*(cloud-0.6),0.,1.);
    c=mix(thin,dense,depth)*(0.27+0.22*wrap+0.18*glow+0.36*bleed);
    // the mould's dimples bend the light on to the floor of the sheet
    c*=1.+f0*1.15; c+=base*pow(clamp(f0+0.42,0.,1.),3.)*0.40; c*=1.+(e0-0.5)*0.16;
    // the layer below tints through, most where the sheet is cut thin
    if(uIsPeel<0.5){ vec3 un=vTint; float see=0.36*exp(-e2*13.); c=mix(c,un*(0.35+0.65*glow)+base*0.16,see*(col>4.5?0.40:col>3.5?0.55:col>2.5?0.42:0.80)); }
    c+=thin*smoothstep(0.17,0.04,ed)*0.13*(0.4+glow);
    if(uIsPeel<0.5){ float sm=smoothstep(0.062,0.026,vEdge.y); c=mix(c,dense*0.10,sm*0.82); }
  } else {
    float v=vMore.w, up=smoothstep(0.55,1.,v), dn=smoothstep(0.45,0.,v); vec3 ab=uPal[int(vInfo.w+0.5)], be=uPal[int(vEdge.w+0.5)];
    vec2 cd2=uSize*0.5-abs(vP.xz); float cd=max(cd2.x,cd2.y), corner=exp(-cd*1.5); float body=0.28+0.28*wrap+0.36*glow;
    c=mix(dense,thin,clamp(0.10+0.35*glow+0.60*corner+0.30*exp(-vP.y*1.6),0.,1.))*body;
    c=mix(c,ab*0.6*(0.35+glow),up*0.20); c=mix(c,be*0.6*(0.35+glow),dn*0.20);
    c+=base*(0.12+0.30*glow)*exp(-pow((v-0.42)*3.4,2.)) + thin*corner*0.12; c*=1.-0.30*pow(abs(v*2.-1.),6.);
    // the knife: drag lines down the cut, and a few long scratches
    float dr=sin(uv.x*37.+sin(uv.y*9.+uv.x*2.3)*1.6), part=smoothstep(0.1,0.8,fract(uv.x*0.43+0.2)); c*=1.+0.075*dr*part; c+=vec3(0.06)*smoothstep(0.94,1.,sin(uv.x*13.+sin(uv.y*3.)*0.7))*glow;
    if(uIsPeel<0.5){ if(vEdge.y<8.5) c*=0.80; if(vEdge.z<8.5) c*=1.-0.75*smoothstep(0.16,0.03,v); }
    c*=1.+(e0-0.5)*0.16; }
  // bubbles at two depths below the surface
  vec3 vv=uInvRot*(-V); vec3 rf=refract(vv,normalize(vN),0.72); vec2 pu=top? rf.xz/max(0.25,-rf.y) : vec2(rf.x*0.5-rf.z*0.5,rf.y);
  float b1=texture2D(uBub,(uv+pu*0.10)*0.36+vec2(0.31,col*0.13)).r-0.5, b2=texture2D(uBub,(uv+pu*0.26)*0.55+vec2(col*0.29,0.57)).r-0.5; c+=(base*0.85+0.10)*(max(b1-0.02,0.)*4.2+max(b2,0.)*2.2); c*=1.-1.3*max(-b1,0.)-0.6*max(-b2,0.);
  if(uIsPeel>0.5){ float th2=0.55+0.45*abs(dot(Nw,uL)); float thru=pow(1.-abs(dot(Nw,V)),1.6); c=mix(mix(thin,dense,0.15+0.7*thru)*(0.40+0.85*th2),c,0.22); c+=base*exp(-min(ed,2.)*5.)*0.28; if(!top){ float v=vMore.w; c=mix(dense*0.75,thin*1.05,smoothstep(0.05,0.5,v)*smoothstep(1.,0.6,v))*(0.6+0.5*th2); } else { float fold=abs(dot(Nw,V)); c*=0.62+0.62*fold*fold; c+=base*0.35*pow(1.-fold,3.); c*=0.93+0.14*texture2D(uBub,uv*0.05).r; } }
  // softbox above and behind, a strip light at the right, a dim warm room
  float sb=box(vW,R,vec3(-4.6,8.,-8.6),vec2(4.6,2.9),1.3); float st=box(vW,R,vec3(9.,9.,1.),vec2(0.9,5.),0.8);
  float n1=texture2D(uBub,uv*0.07).r, wet=smoothstep(0.42,0.85,0.5+0.5*sin(uv.x*1.9+uv.y*0.6+sin(uv.y*2.6+uv.x)*1.2+sin(uv.x*7.+uv.y*5.)*0.35)+(n1-0.5)*2.4);
  vec3 spec=vec3(1.,0.97,0.93)*sb*(0.03+0.10*smoothstep(0.55,0.9,wet)+0.75*fr)*wet+vec3(1.,0.95,0.88)*box(vW,R,vec3(4.,9.,11.),vec2(6.,3.2),1.2)*(top?0.035:0.16)*(1.+3.*fr)+vec3(1.,0.86,0.66)*st*(0.05+0.4*fr);
  vec3 H=normalize(normalize(vec3(-3.9,8.,-7.6)-vW)+V); float nh=max(dot(Nw,H),0.); spec+=vec3(1.)*(pow(nh,420.)*0.95+pow(nh,60.)*0.06*wet); spec+=vec3(1.)*pow(max(dot(Nw,normalize(vec3(0.5,0.7,0.35)+V)),0.),160.)*0.26;
  if(top) spec*=(1.-0.35*smoothstep(0.10,0.0,ed))*(uIsPeel<0.5?1.-0.85*smoothstep(0.065,0.03,vEdge.y):1.);
  spec+=fr*mix(vec3(0.02,0.05,0.02),vec3(0.15,0.11,0.08),smoothstep(-0.2,0.7,R.y));
  if(top && uIsPeel<0.5){
    vec2 cc=vP.xz+uSize*0.5; vec2 f=fract(cc)-0.5; float hi=D.r; float eb=min(min(vEdge.x,vEdge.y),min(vEdge.z,vEdge.w));
    if(hi>4.5){ float pu3=0.5+0.5*sin(uT*9.); c=c*(1.1+0.35*pu3)+base*0.2*pu3; c=mix(c,vec3(0.03,0.01,0.02),smoothstep(0.15,0.125,eb)*0.8); c=mix(c,mix(vec3(2.,1.95,1.8),vec3(0.2,1.9,1.9),pu3),smoothstep(0.11,0.09,eb)); }
    else if(hi>3.5){ float da=step(0.5,fract((cc.x+cc.y)*3.)); c=mix(c,vec3(0.05,0.01,0.),smoothstep(0.125,0.10,eb)*0.85); c=mix(c,vec3(1.9,1.5,0.1),smoothstep(0.085,0.065,eb)*(0.25+0.75*da)); spec*=1.-smoothstep(0.12,0.09,eb)*0.7; }
    else if(hi>2.5){ float s=step(0.55,fract((cc.x+cc.y)*2.5)); c=mix(c,vec3(0.02),0.30*s+0.2); spec*=0.6; }
    else if(hi>1.5){ float pu2=0.6+0.4*sin(uT*4.); c=mix(c,vec3(0.05,0.01,0.),smoothstep(0.125,0.10,eb)*0.85); c=mix(c,vec3(1.9,0.75,0.04),smoothstep(0.085,0.065,eb)*pu2); spec*=1.-smoothstep(0.12,0.09,eb)*0.7; }
    else if(hi>0.5){ c=c*1.22+base*0.18+0.02; c=mix(c,vec3(0.03,0.01,0.02),smoothstep(0.125,0.105,eb)*0.8); c=mix(c,vec3(2.,1.95,1.8),smoothstep(0.085,0.065,eb)); }
    if(D.b>1.5){ float r=length(f), q=smoothstep(0.17,0.155,r)*smoothstep(0.085,0.10,r); c=mix(c,vec3(0.02),smoothstep(0.20,0.185,r)*smoothstep(0.06,0.075,r)); c=mix(c,vec3(2.,1.95,1.8),q); spec*=1.-q; }
    if(mod(D.b,2.)>0.5){ c=mix(c,vec3(1.,0.95,0.8),smoothstep(0.07,0.05,eb)*0.5); }
    float g=D.g; if(g>0.5){ vec2 o=f; if(D.a>1.5){ float sp=floor(D.a/2.)-1., sd=mod(D.a,2.)>0.5?0.32:0.25; o=f-vec2(mod(sp,3.)-1.,floor(sp/3.)-1.)*sd; if(sd>0.3) o*=1.25; } float r=length(o); if(g>7.5){ float q=smoothstep(0.125,0.11,r); c=mix(c,vec3(0.03,0.02,0.02),q*0.62); c=mix(c,vec3(1.),smoothstep(0.035,0.025,r)*0.8); spec*=1.-q*0.8; } else { float q=smoothstep(0.205,0.19,r); c=mix(c,vec3(0.98,0.97,0.93),q); vec3 u=uPal[int(g-0.5)]; u=mix(u,vec3(1.),0.06); float qq=smoothstep(0.165,0.15,r); float em=emb(f*2.2+0.5,g-1.); c=mix(c,u*(0.75+em*0.5),qq); spec*=1.-q*0.75; spec+=vec3(1.)*smoothstep(0.045,0.02,length(o-vec2(-0.06,-0.06)))*q*0.7; } }
    if(mod(D.a,2.)>0.5){ vec2 o=f*0.62; float r=length(o*vec2(1.,1.25)); float q=smoothstep(0.15,0.135,r); c=mix(c,vec3(0.01,0.07,0.01),q); float q2=smoothstep(0.125,0.10,r); c=mix(c,mix(vec3(0.10,0.50,0.02),vec3(0.55,1.0,0.12),smoothstep(0.1,-0.1,o.y+o.x)),q2); spec+=vec3(1.)*smoothstep(0.04,0.015,length(o-vec2(-0.04,-0.05)))*0.9; }
  } else if(uIsPeel<0.5 && vInfo.z>1.5){ vec2 o=vec2(fract(vMore.x)-0.5,(vMore.w-0.5)*${TH.toFixed(3)}); o*=0.72; float r=length(o*vec2(1.,1.1)); float q=smoothstep(0.125,0.112,r); c=mix(c,vec3(0.01,0.07,0.01),q); c=mix(c,mix(vec3(0.10,0.50,0.02),vec3(0.55,1.0,0.12),smoothstep(-0.1,0.1,o.y)),smoothstep(0.105,0.085,r)); spec+=vec3(1.)*smoothstep(0.035,0.012,length(o-vec2(-0.03,0.04)))*0.9; }
  vec3 outc=c+spec; float al=1.;
  if(uMirror>0.5){ al=0.26*exp(-vP.y*2.2); outc*=al*0.9; }
  outc=max(vec3(0.),outc); float lum=dot(outc,vec3(0.3,0.59,0.11)); outc=max(vec3(0.),mix(vec3(lum),outc,1.08)); outc=outc*(1.+outc*0.16)/(1.+outc*0.40); gl_FragColor=vec4(pow(outc*1.1,vec3(0.5)),al); if(uIsPeel>0.5) gl_FragColor.a=clamp((top?0.80:0.96)+dot(spec,vec3(0.5))+0.12*vFold,0.,1.); if(uMirror>0.5) gl_FragColor=vec4(gl_FragColor.rgb*al,al); }`;
const GVERT = /* glsl */ `varying vec3 vP; varying vec2 vW2; uniform mat3 uInvRot; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW2=w.xz; vP=uInvRot*w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
/** the coloured light on the leaf, marched once per board into a small map: many rays, no noise */
const MFRAG = /* glsl */ `
precision highp float; varying vec2 vUv; uniform sampler2D uC; ${COMMON} ${LIGHT}
void main(){ vec3 vP=uInvRot*vec3((vUv.x-0.5)*26.,0.,(vUv.y-0.5)*22.); vec3 l=uInvRot*normalize(uL*vec3(1.,0.62,1.)); vec3 cau=vec3(0.); float sh=0.;
  for(int k=0;k<48;k++){ float a=float(k)*2.39996, rr=sqrt((float(k)+0.5)/48.); vec3 ll=normalize(l+vec3(cos(a),0.,sin(a))*0.22*rr); vec3 q=vP+ll*0.19*(fract(float(k)*0.618)-0.5); float len=0.; vec4 tint=vec4(0.); for(int i=0;i<20;i++){ q+=ll*0.19; float in1=smoothstep(-0.1,0.15,hAt(q.xz)-q.y); if(in1>0.){ tint+=vec4(texture2D(uC,(q.xz+uSize*0.5)/uSize).rgb,1.)*in1*exp(-len*1.5); len+=0.19*in1; } } if(len>0.){ vec3 t=tint.rgb/tint.a; cau+=t*t*exp(-len*0.42)*(1.-exp(-len*3.)); sh+=1.-exp(-len*2.); } }
  gl_FragColor=vec4(cau/48.*1.6,sh/48.); }`;
const GFRAG = /* glsl */ `
precision highp float; varying vec3 vP; varying vec2 vW2; uniform sampler2D uM; uniform float uAmt; ${COMMON} ${LIGHT}
void main(){ vec2 u=vW2/vec2(26.,22.)+0.5; vec4 m=vec4(0.); for(int k=0;k<21;k++){ float a=float(k)*2.39996; m+=texture2D(uM,u+vec2(cos(a),sin(a)*1.18)*0.0042*sqrt(float(k))); } m/=21.;
  vec2 d=abs(vP.xz)-uSize*0.5; float o=length(max(d,0.)); float caus=0.62+0.55*pow(abs(sin(vP.x*2.3+sin(vP.z*1.9+uT*0.3)*1.4)*sin(vP.z*2.7+sin(vP.x*1.5-uT*0.24)*1.6)),1.6)+0.5*exp(-o*2.4);
  float fade=smoothstep(4.6,0.2,o); float ao=exp(-o*3.2)*0.5; vec3 c=m.rgb*caus*caus*uAmt*1.6*fade; float gl=dot(c,vec3(0.3,0.59,0.11)); c=mix(vec3(gl),c,0.78); c=c/(1.+0.9*max(c.r,max(c.g,c.b))); gl_FragColor=vec4(pow(c/(1.+c*0.4),vec3(0.6))*smoothstep(0.,0.03,max(c.r,max(c.g,c.b))),clamp(m.a*0.72*fade*fade+ao*uAmt,0.,0.9)); }`;

function piece(g: Geo, b: Board, i: number, k: number, mode: 'slab' | 'peel', group: Set<number> | null, base: number, yTop: boolean, sheetOf: (a: number, b: number) => boolean) {
  const w = b.w, h = b.h, x = i % w, z = (i / w) | 0, X0 = x - w / 2, Z0 = z - h / 2, col = b.col[i][k], seed = b.seed[i][k], y0 = k * TH;
  const nb = [x < w - 1 ? i + 1 : -1, x > 0 ? i - 1 : -1, z < h - 1 ? i + w : -1, z > 0 ? i - w : -1];
  const solid = (n: number) => n >= 0 && (mode === 'peel' ? group!.has(n) && b.col[n].length > k && k >= b.col[n].length - 2 : b.col[n].length > k), same = (n: number) => n >= 0 && sheetOf(i, n);
  // tops round off towards anything that is not the same sheet and not taller, corners too, so neighbours always meet
  const lows: [number, number][] = []; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const X = x + a, Z = z + c, n = Z * w + X; if (!a && !c) continue; const out = X < 0 || Z < 0 || X >= w || Z >= h || !solid(n); if (out || (b.col[n].length === k + 1 && !same(n) && mode === 'slab')) lows.push([a, c]); }
  const R = 0.13, hAt = (u: number, v: number) => { let d = R; for (const [a, c] of lows) d = Math.min(d, Math.hypot(Math.max(a - u, 0, u - a - 1), Math.max(c - v, 0, v - c - 1))); return d >= R ? 0 : R * 0.75 * (1 - Math.sqrt(Math.max(0, 1 - (1 - d / R) ** 2))); };
  const push = (px: number, py: number, pz: number, n: T.Vector3, info: number[], ed: number[], more: number[]) => { g.p.push(px, py, pz); g.n.push(n.x, n.y, n.z); g.a.push(...info); g.b.push(...ed); g.s.push(...more); g.t.push(...tint); }; let tint = PAL[col] ?? [0, 0, 0];
  const V = new T.Vector3();
  if (yTop) {
    // how far each point is from the sheet's own edge, round corners too, and the known colour below, blended from cell to cell
    const inS = (ax: number, az: number) => { if (ax < 0 || az < 0 || ax >= w || az >= h) return false; const n = az * w + ax; return n === i || (same(n) && solid(n) && b.col[n].length === k + 1); }, far: [number, number][] = []; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) if (!inS(x + a, z + c)) far.push([a, c]);
    const dist = (u: number, v: number) => { let m = 1.2; for (const [a, c] of far) m = Math.min(m, Math.hypot(Math.max(a - u, 0, u - a - 1), Math.max(c - v, 0, v - c - 1))); return m; };
    // the same to what is not in this sheet at any height: where a dark seam shows that it ends
    const other: [number, number][] = []; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const X = x + a, Z = z + c, n = Z * w + X; if ((a || c) && !(X >= 0 && Z >= 0 && X < w && Z < h && same(n))) other.push([a, c]); }
    const rim = (u: number, v: number) => { let m = 1.2; for (const [a, c] of other) m = Math.min(m, Math.hypot(Math.max(a - u, 0, u - a - 1), Math.max(c - v, 0, v - c - 1))); return m; };
    const under = (ax: number, az: number) => { const n = inS(ax, az) ? az * w + ax : i, q = k > 0 ? b.col[n][k - 1] : -1; return q >= 0 && q < 6 ? PAL[q] : PAL[col]; };
    const tintAt = (u: number, v: number) => { const a = u < 0.5 ? -1 : 1, c = v < 0.5 ? -1 : 1, fu = Math.abs(u - 0.5), fv = Math.abs(v - 0.5), p = under(x, z), q = under(x + a, z), e = under(x, z + c), d = inS(x + a, z) && inS(x, z + c) ? under(x + a, z + c) : p; return p.map((_, j) => (p[j] * (1 - fu) + q[j] * fu) * (1 - fv) + (e[j] * (1 - fu) + d[j] * fu) * fv); };
    const at = (u: number, v: number) => { tint = tintAt(u, v); const y = y0 + TH - hAt(u, v), e = 0.012, U = Math.min(Math.max(u, e), 1 - e), W = Math.min(Math.max(v, e), 1 - e); V.set(-(hAt(U - e, W) - hAt(U + e, W)) / (2 * e) * -1, 1, (hAt(U, W + e) - hAt(U, W - e)) / (2 * e)); V.x = (hAt(U + e, W) - hAt(U - e, W)) / (2 * e); V.normalize(); push(X0 + u, y, Z0 + v, V, [col, i, 0, 0], [dist(u, v), rim(u, v), 9, 9], [X0 + u, Z0 + v, base, 1]); };
    for (let a = 0; a < CUTS.length - 1; a++) for (let c = 0; c < CUTS.length - 1; c++) { const u0 = CUTS[a], u1 = CUTS[a + 1], v0 = CUTS[c], v1 = CUTS[c + 1]; at(u0, v0); at(u0, v1); at(u1, v1); at(u0, v0); at(u1, v1); at(u1, v0); g.cells.push(i, i); }
  }
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]], above = k + 1 < b.col[i].length ? b.col[i][k + 1] : col, below = k > 0 ? b.col[i][k - 1] : col;
  for (let d = 0; d < 4; d++) {
    if (solid(nb[d])) continue; const [dx, dz] = dirs[d], SU = 8, SV = 5, perp = d < 2 ? [2, 3] : [0, 1], conv = perp.map((q) => !solid(nb[q]));
    const at = (u: number, v: number) => { const uu = d < 2 ? (d === 0 ? 1 : 0) : u, vv = d < 2 ? u : d === 2 ? 1 : 0, topY = yTop ? TH - hAt(uu, vv) : TH, y = y0 + v * topY; V.set(dx, Math.sign(v - 0.5) * Math.abs((v - 0.5) * 2) ** 2.2 * 1.25, dz); const e = u > 0.88 && conv[0] ? (u - 0.88) / 0.12 : u < 0.12 && conv[1] ? -(0.12 - u) / 0.12 : 0; if (d < 2) V.z += e * 0.7; else V.x += e * 0.7; V.normalize(); push(X0 + uu, y, Z0 + vv, V, [col, i, seed ? 2 : 1, above >= 0 && above < 6 ? above : col], [9, mode === 'slab' && !yTop ? 8 : 9, mode === 'slab' && nb[d] >= 0 && b.col[nb[d]].length === k && !(yTop && same(nb[d])) ? 8 : 9, below >= 0 && below < 6 ? below : col], [(d < 2 ? Z0 + vv : X0 + uu) + w / 2 + (d < 2 ? (h - w) / 2 : 0), y, base, v]); };
    const flip = d === 0 || d === 3; for (let a = 0; a < SU; a++) for (let c = 0; c < SV; c++) { const u0 = a / SU, u1 = (a + 1) / SU, v0 = c / SV, v1 = (c + 1) / SV, q: [number, number][] = flip ? [[u1, v0], [u0, v0], [u0, v1], [u1, v0], [u0, v1], [u1, v1]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]]; for (const [u, v] of q) at(u, v); g.cells.push(i, i); }
  }
  if (mode === 'peel' && (k === 0 || !solidBelow(b, i, k, group))) { const at = (u: number, v: number) => { V.set(0, -1, 0); push(X0 + u, y0, Z0 + v, V, [col, i, 0, 0], [9, 9, 9, 9], [X0 + u, Z0 + v, base, 0]); }; const M = 8; for (let a = 0; a < M; a++) for (let c = 0; c < M; c++) { const u0 = a / M, u1 = (a + 1) / M, v0 = c / M, v1 = (c + 1) / M; at(u0, v0); at(u1, v1); at(u0, v1); at(u0, v0); at(u1, v0); at(u1, v1); g.cells.push(i, i); } }
}
const solidBelow = (b: Board, i: number, k: number, group: Set<number> | null) => !!group && b.col[i].length - 1 === k && b.col[i][k] === COCONUT && k > 0;
function toGeometry(g: Geo) { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(g.p, 3)); q.setAttribute('aTint', new T.Float32BufferAttribute(g.t, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(g.n, 3)); q.setAttribute('aInfo', new T.Float32BufferAttribute(g.a, 4)); q.setAttribute('aEdge', new T.Float32BufferAttribute(g.b, 4)); q.setAttribute('aMore', new T.Float32BufferAttribute(g.s, 4)); q.computeBoundingSphere(); return q; }
const emptyGeo = (): Geo => ({ t: [], p: [], n: [], a: [], b: [], s: [], cells: [] });

type Peel = { mesh: T.Mesh; mat: T.ShaderMaterial; t: number; dur: number; len: number; kind: 'peel' | 'lift' | 'peek'; pace: number; done: () => void; snap?: () => void; snapped: boolean; hit: [number, number] };
export class LapisScene {
  private map = new T.WebGLRenderTarget(416, 352, { type: T.HalfFloatType, depthBuffer: false }); private mapMat: T.ShaderMaterial; private mapScene = new T.Scene(); private mapCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); private mapOld = true;
  private r: T.WebGLRenderer; private scene = new T.Scene(); private cam = new T.PerspectiveCamera(22, 1, 0.5, 120); private slab = new T.Group(); private mesh: T.Mesh; private mirror: T.Mesh; private ground: T.Mesh; private mat: T.ShaderMaterial; private cells: number[] = [];
  private u: Record<string, T.IUniform>; private hTex: T.DataTexture; private dTex: T.DataTexture; private cTex: T.DataTexture; private t = 0; private imp = 0; private peels: Peel[] = []; private ray = new T.Raycaster(); private w = 4; private h = 4; private layers = 4; private board: Board | null = null; private yaw = 0; yawTo = 0; reduced = false; private dists: number[] = []; frameMs = 0; mid = 0;
  private constructor(private canvas: HTMLCanvasElement, emb: T.Texture, bub: T.Texture) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); this.r.setClearColor(0, 0); this.r.outputColorSpace = T.LinearSRGBColorSpace;
    const tex = (n: number) => { const d = new T.DataTexture(new Uint8Array(n * 4), n, 1); d.needsUpdate = true; return d; }; this.hTex = tex(1); this.dTex = tex(1); this.cTex = tex(1);
    this.u = { uT: { value: 0 }, uImp: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, -9, 0)) }, uSize: { value: new T.Vector2(4, 4) }, uH: { value: this.hTex }, uD: { value: this.dTex }, uC: { value: this.cTex }, uM: { value: null }, uEmb: { value: emb }, uBub: { value: bub }, uPal: { value: PAL.map((c) => new T.Vector3(...c)) }, uL: { value: new T.Vector3(-0.42, 0.66, -0.62).normalize() }, uCam: { value: new T.Vector3() }, uRot: { value: new T.Matrix3() }, uInvRot: { value: new T.Matrix3() } };
    this.mat = this.jelly({}); const mm = this.jelly({ uMirror: { value: 1 } }); mm.side = T.BackSide; mm.transparent = true; mm.depthWrite = false; mm.blending = T.CustomBlending; mm.blendSrc = T.OneFactor; mm.blendDst = T.OneMinusSrcAlphaFactor;
    const gm = new T.ShaderMaterial({ vertexShader: GVERT, fragmentShader: GFRAG, uniforms: { ...this.u, uAmt: { value: 1 }, uM: { value: this.map.texture } }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, premultipliedAlpha: true });
    this.mapMat = new T.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: MFRAG, uniforms: this.u, depthTest: false, depthWrite: false }); const mq = new T.Mesh(new T.PlaneGeometry(2, 2), this.mapMat); mq.frustumCulled = false; this.mapScene.add(mq);
    this.mesh = new T.Mesh(new T.BufferGeometry(), this.mat); this.mirror = new T.Mesh(this.mesh.geometry, mm); this.ground = new T.Mesh(new T.PlaneGeometry(26, 22).rotateX(-Math.PI / 2), gm); this.ground.renderOrder = -2; this.mirror.renderOrder = -1; this.mesh.frustumCulled = this.mirror.frustumCulled = false; this.slab.add(this.mesh, this.mirror); this.scene.add(this.ground, this.slab); this.resize();
  }
  private jelly(extra: Record<string, T.IUniform>) { return new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...this.u, uMirror: { value: 0 }, uIsPeel: { value: 0 }, uPeel: { value: 0 }, uLen: { value: 1 }, uR: { value: 0.4 }, uThick: { value: TH }, uSnap: { value: 0 }, uFly: { value: 0 }, uTwist: { value: 0 }, uDir: { value: new T.Vector2(1, 0) }, uOrg: { value: new T.Vector2() }, uMid: { value: new T.Vector3() }, uTo: { value: new T.Vector3() }, ...extra } }); }
  static async create(canvas: HTMLCanvasElement) {
    const L = new T.TextureLoader(), [emb, bub] = await Promise.all([L.loadAsync(art('emboss.webp')), L.loadAsync(art('bubbles.webp'))]); emb.generateMipmaps = false; emb.minFilter = T.LinearFilter; bub.wrapS = bub.wrapT = T.RepeatWrapping; bub.anisotropy = 4; emb.colorSpace = bub.colorSpace = T.NoColorSpace; const s = new LapisScene(canvas, emb, bub); s.resize(); return s;
  }
  resize() { const w = this.canvas.clientWidth || 1280, h = this.canvas.clientHeight || 720; this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.frame(); }
  /** a fixed three-quarter view, as near as the whole slab allows */
  private frame() {
    const el = 1.0, az = 0.5, dir = new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), H = this.layers * TH, aim = new T.Vector3(0, H * 0.45, 0); let lo = 4, hi = 80, mid = 0; this.cam.clearViewOffset(); this.cam.updateProjectionMatrix();
    for (let k = 0; k < 26; k++) { const d = (lo + hi) / 2; this.cam.position.copy(aim).addScaledVector(dir, d); this.cam.lookAt(aim); this.cam.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const x of [-1, 1]) for (const y of [0, H]) for (const z of [-1, 1]) { const p = new T.Vector3(x * this.w / 2, y, z * this.h / 2).project(this.cam); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); } const ok = x1 - x0 < 1.24 && y1 - y0 < 1.84; mid = (y0 + y1) / 2; if (ok) hi = d; else lo = d; }
    this.cam.position.copy(aim).addScaledVector(dir, hi); this.cam.lookAt(aim); const vh = 1000 / this.cam.aspect; this.cam.setViewOffset(1000, vh, 0, (-0.02 - mid) * vh * 0.5, 1000, vh); this.mid = mid; this.cam.updateMatrixWorld(); this.u.uCam.value.copy(this.cam.position);
  }
  newSlab(b: Board, layers: number) { for (const p of this.peels) { this.slab.remove(p.mesh); p.mesh.geometry.dispose(); } this.peels = []; this.w = b.w; this.h = b.h; this.layers = layers; this.yaw = this.yawTo = 0; const mk = () => { const t = new T.DataTexture(new Uint8Array(b.w * b.h * 4), b.w, b.h); t.magFilter = t.minFilter = T.NearestFilter; return t; }; this.hTex.dispose(); this.dTex.dispose(); this.cTex.dispose(); this.hTex = mk(); this.dTex = mk(); this.cTex = mk(); this.cTex.magFilter = T.LinearFilter; this.u.uH.value = this.hTex; this.u.uD.value = this.dTex; this.u.uC.value = this.cTex; this.u.uSize.value.set(b.w, b.h); this.frame(); this.setBoard(b); for (const m of [this.mesh, this.mirror, this.ground]) { const u = (m.material as T.ShaderMaterial).uniforms; u.uH.value = this.hTex; if (u.uD) u.uD.value = this.dTex; u.uC.value = this.cTex; } }
  setBoard(b: Board) {
    this.board = b; const g = emptyGeo(), top0 = b.col.map((c) => (c.length ? c[c.length - 1] : -2)), part = top0.map(() => -1); top0.forEach((c, i) => { if (c < 0 || part[i] >= 0) return; const q = [i]; part[i] = i; for (let k = 0; k < q.length; k++) for (const m of neighbours(q[k], b.w, b.h)) if (part[m] < 0 && top0[m] === c) { part[m] = i; q.push(m); } }); const sheet = (i: number, n: number) => part[n] >= 0 && part[n] === part[i];
    for (let i = 0; i < b.col.length; i++) { const s = b.col[i], nb = neighbours(i, b.w, b.h), outer = nb.length < 4, low = outer ? 0 : Math.min(...nb.map((n) => b.col[n].length)); for (let k = 0; k < s.length; k++) { const top = k === s.length - 1; if (!top && k < low) continue; if (s[k] < 0) continue; piece(g, b, i, k, 'slab', null, k * TH, top, sheet); } }
    this.mesh.geometry.dispose(); const q = toGeometry(g); this.mesh.geometry = q; this.mirror.geometry = q; this.cells = g.cells;
    const hd = this.hTex.image.data as Uint8Array, cd = this.cTex.image.data as Uint8Array; for (let i = 0; i < b.col.length; i++) { hd[i * 4] = b.col[i].length; let r = 0, gg = 0, bl = 0, n = 0; for (const c of b.col[i]) { if (c === UNKNOWN || c > 5) continue; r += PAL[c][0]; gg += PAL[c][1]; bl += PAL[c][2]; n++; } cd[i * 4] = n ? 255 * Math.min(1, r / n) : 0; cd[i * 4 + 1] = n ? 255 * Math.min(1, gg / n) : 0; cd[i * 4 + 2] = n ? 255 * Math.min(1, bl / n) : 0; cd[i * 4 + 3] = 255; } this.hTex.needsUpdate = this.cTex.needsUpdate = true; this.mapOld = true;
  }
  /** per-cell marks: hover 1, the rival's eye 2, blocked 3; what is known underneath (colour+1, 8 = not known); pinned; seed on top */
  marks(f: (i: number) => [number, number, number, number]) { const d = this.dTex.image.data as Uint8Array; for (let i = 0; i < this.w * this.h; i++) d.set(f(i), i * 4); this.dTex.needsUpdate = true; }
  impulse(x: number, z: number, amp: number) { if (this.reduced) amp *= 0.15; const v = this.u.uImp.value[this.imp++ % 4] as T.Vector4; v.set(x, z, this.t, amp); }
  private center(cells: number[]): [number, number] { let x = 0, z = 0; for (const i of cells) { x += (i % this.w) + 0.5 - this.w / 2; z += ((i / this.w) | 0) + 0.5 - this.h / 2; } return [x / cells.length, z / cells.length]; }
  /** peels a sheet off the board as it was; `to` is where on screen (0..1) it is eaten. A lift only raises it and lays it back. */
  peel(before: Board, cells: number[], to: [number, number], kind: 'peel' | 'lift' | 'peek', snap: (() => void) | undefined, done: () => void, pace = 1) {
    const group = new Set(cells), g = emptyGeo(), two = kind !== 'peek' && cells.some((i) => before.col[i][before.col[i].length - 1] === COCONUT && before.col[i].length > 1); let top = 0; for (const i of cells) { const n = before.col[i].length, k = n - 1, sticky = kind !== 'peek' && before.col[i][k] === COCONUT && k > 0; top = Math.max(top, n * TH); const base = (sticky ? k - 1 : k) * TH; piece(g, before, i, k, 'peel', group, base, true, (a, b) => group.has(a) && group.has(b)); if (sticky) piece(g, before, i, k - 1, 'peel', group, base, false, (a, b) => group.has(a) && group.has(b)); }
    const inv = new T.Matrix4().copy(this.slab.matrixWorld).invert(), from = kind !== 'peel' ? new T.Vector2(-0.35, 1) : new T.Vector2(to[0] < 0.5 ? -1 : 1, 0.55), d3 = new T.Vector3(from.x, 0, from.y).transformDirection(inv), dir = new T.Vector2(-d3.x, -d3.z).normalize(); let lo = Infinity, hi = -Infinity; for (const i of cells) for (const [cx, cz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const s = ((i % this.w) + cx - this.w / 2) * dir.x + (((i / this.w) | 0) + cz - this.h / 2) * dir.y; lo = Math.min(lo, s); hi = Math.max(hi, s); }
    const [cx, cz] = this.center(cells), thick = two ? TH * 2 : TH, mid = new T.Vector3(cx, top - thick / 2, cz), m = this.jelly({ uIsPeel: { value: 1 }, uThick: { value: thick }, uR: { value: 0.3 + Math.min(0.5, (hi - lo) * 0.07) }, uDir: { value: dir }, uOrg: { value: new T.Vector2(dir.x * lo, dir.y * lo) }, uMid: { value: mid }, uLen: { value: hi - lo } }); m.side = T.DoubleSide; m.transparent = true;
    const v = new T.Vector3(to[0] * 2 - 1, 1 - to[1] * 2, 0.5).unproject(this.cam).sub(this.cam.position).normalize(), D = this.cam.position.length() * 0.8; m.uniforms.uTo.value.copy(this.cam.position).addScaledVector(v, D).applyMatrix4(inv); m.uniforms.uTwist.value = to[0] < 0.5 ? 1.5 : -1.5;
    const mesh = new T.Mesh(toGeometry(g), m); mesh.frustumCulled = false; this.slab.add(mesh); const len = hi - lo, dur = (kind === 'lift' ? 1.5 : kind === 'peek' ? 1.15 : (0.5 + Math.min(0.42, len * 0.07)) * pace) * (this.reduced ? 0.5 : 1); this.peels.push({ mesh, mat: m, t: 0, dur, len, kind, pace, done, snap, snapped: false, hit: [cx, cz] }); this.impulse(cx - dir.x * len * 0.4, cz - dir.y * len * 0.4, -0.35);
  }
  /** drops every sheet in the air without finishing it */
  clear() { for (const p of this.peels.slice()) this.drop(p); }
  get busy() { return this.peels.length > 0; }
  turn() { this.yawTo += Math.PI; }
  get turned() { return Math.round(this.yawTo / Math.PI) % 2 !== 0; }
  pick(x: number, y: number): number { const rc = this.canvas.getBoundingClientRect(); this.ray.setFromCamera(new T.Vector2(((x - rc.left) / rc.width) * 2 - 1, 1 - ((y - rc.top) / rc.height) * 2), this.cam); const hit = this.ray.intersectObject(this.mesh, false)[0]; return hit && hit.faceIndex != null ? this.cells[hit.faceIndex] ?? -1 : -1; }
  /** where the middle of a cell's top is on screen, 0..1 */
  /** cells whose top is out of sight behind taller jelly: the page gives each a small marker to click */
  hidden(): number[] {
    const b = this.board; if (!b) return []; const out: number[] = [], eye = this.slab.worldToLocal(this.cam.position.clone());
    for (let i = 0; i < b.col.length; i++) { const n = b.col[i].length; if (!n) continue; let seen = 0;
      for (let a = 0; a < 25; a++) { const p = new T.Vector3((i % this.w) + 0.1 + 0.2 * (a % 5) - this.w / 2, n * TH, ((i / this.w) | 0) + 0.1 + 0.2 * Math.floor(a / 5) - this.h / 2), d = eye.clone().sub(p).normalize(); let clear = true;
        for (let k = 1; k < 80 && clear; k++) { p.addScaledVector(d, 0.05); const x = Math.floor(p.x + this.w / 2), z = Math.floor(p.z + this.h / 2); if (x < 0 || z < 0 || x >= this.w || z >= this.h) break; if (b.col[z * this.w + x].length * TH > p.y) clear = false; }
        if (clear) seen++; }
      if (seen < 4) out.push(i); }
    return out;
  }
  /** where on a cell's top a dot is whole on screen: one of nine places, the middle first, or a corner when a seed has the middle */
  spot(i: number, seed: boolean): number {
    const b = this.board; if (!b || !b.col[i]?.length) return 0; const eye = this.slab.worldToLocal(this.cam.position.clone()), y = b.col[i].length * TH, x0 = (i % this.w) - this.w / 2 + 0.5, z0 = ((i / this.w) | 0) - this.h / 2 + 0.5, d0 = seed ? 0.32 : 0.25, r0 = seed ? 0.17 : 0.21; let best = seed ? 1 : 0, bs = -1;
    for (const k of seed ? [1, 3, 7, 9] : [0, 1, 2, 3, 4, 6, 7, 8, 9]) { const ox = k ? ((k - 1) % 3 - 1) * d0 : 0, oz = k ? (((k - 1) / 3 | 0) - 1) * d0 : 0; let n = 0; for (let a = 0; a < 9; a++) { const t = a * 0.785, rr = a < 8 ? r0 : 0, p = new T.Vector3(x0 + ox + Math.cos(t) * rr, y, z0 + oz + Math.sin(t) * rr), d = eye.clone().sub(p).normalize(); let clear = true; for (let q = 1; q < 60 && clear; q++) { p.addScaledVector(d, 0.06); const X = Math.floor(p.x + this.w / 2), Z = Math.floor(p.z + this.h / 2); if (X < 0 || Z < 0 || X >= this.w || Z >= this.h) break; if (b.col[Z * this.w + X].length * TH > p.y + 0.02) clear = false; } if (clear) n++; } if (n > bs) { bs = n; best = k; } if (n === 9) break; }
    return best;
  }
  at(i: number, rim = false): [number, number] { const b = this.board!, p = new T.Vector3((i % this.w) + 0.5 - this.w / 2, (rim ? Math.max(b.col[i].length, ...neighbours(i, this.w, this.h).map((n) => b.col[n].length)) : b.col[i].length) * TH, ((i / this.w) | 0) + 0.5 - this.h / 2).applyMatrix4(this.slab.matrixWorld).project(this.cam); return [p.x * 0.5 + 0.5, 0.5 - p.y * 0.5]; }
  centre(cells: number[]): [number, number] { let best = cells[0], bd = Infinity; const [cx, cz] = this.center(cells); for (const i of cells) { const d = ((i % this.w) + 0.5 - this.w / 2 - cx) ** 2 + (((i / this.w) | 0) + 0.5 - this.h / 2 - cz) ** 2; if (d < bd) { bd = d; best = i; } } return this.at(best); }
  /** a box on screen (0..1) round each column still standing, and the part of it that is its top */
  boxes(): { i: number; x0: number; y0: number; x1: number; y1: number }[] {
    const b = this.board, out: { i: number; x0: number; y0: number; x1: number; y1: number }[] = []; if (!b) return out;
    for (let i = 0; i < b.col.length; i++) { if (!b.col[i].length) continue; let x0 = 9, y0 = 9, x1 = -9, y1 = -9; for (const dx of [0, 1]) for (const dz of [0, 1]) for (const y of [0, b.col[i].length * TH]) { const p = new T.Vector3((i % this.w) + dx - this.w / 2, y, ((i / this.w) | 0) + dz - this.h / 2).applyMatrix4(this.slab.matrixWorld).project(this.cam), X = p.x * 0.5 + 0.5, Y = 0.5 - p.y * 0.5; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } out.push({ i, x0, y0, x1, y1 }); }
    return out;
  }
  render(dt: number) {
    this.t += dt; this.u.uT.value = this.t; const dy = this.yawTo - this.yaw; this.yaw += this.reduced ? dy : dy * (1 - Math.exp(-7 * dt)); if (Math.abs(dy) < 0.002) this.yaw = this.yawTo; this.slab.rotation.y = this.yaw; this.slab.updateMatrixWorld(); this.u.uRot.value.setFromMatrix4(this.slab.matrixWorld); this.u.uInvRot.value.copy(this.u.uRot.value).transpose();
    for (const p of this.peels.slice()) {
      p.t += dt; const k = p.t / p.dur, u = p.mat.uniforms;
      if (p.kind !== 'peel') { const e = k < 0.3 ? T.MathUtils.smoothstep(k, 0, 0.3) : k > 0.72 ? 1 - T.MathUtils.smoothstep(k, 0.72, 1) : 1; u.uPeel.value = e * (p.len * 0.44 + 0.2); if (k >= 1) { this.drop(p); this.impulse(p.hit[0], p.hit[1], 0.5); p.done(); } continue; }
      const cur = Math.min(1, k), ease = cur < 0.35 ? 1.3 * cur * cur / 0.35 * 0.5 : T.MathUtils.lerp(0.2275, 1, ((cur - 0.35) / 0.65) ** 1.15); u.uPeel.value = ease * (p.len + 0.3); if (k >= 1 && !p.snapped) { p.snapped = true; this.impulse(p.hit[0], p.hit[1], 1.15); p.snap?.(); }
      if (k > 1) { u.uFly.value = Math.min(1, (p.t - p.dur) / (this.reduced ? 0.15 : 0.40 * p.pace)); if (u.uFly.value >= 1) { this.drop(p); p.done(); } }
    }
    if (this.mapOld || dy !== 0) { this.mapOld = false; this.r.setRenderTarget(this.map); this.r.render(this.mapScene, this.mapCam); this.r.setRenderTarget(null); }
    const t0 = performance.now(); this.r.render(this.scene, this.cam); this.frameMs = performance.now() - t0;
  }
  private drop(p: Peel) { this.slab.remove(p.mesh); p.mesh.geometry.dispose(); p.mat.dispose(); this.peels = this.peels.filter((x) => x !== p); }
  get info() { return { tris: this.r.info.render.triangles, calls: this.r.info.render.calls }; }
  dispose() { for (const p of this.peels.slice()) this.drop(p); this.mesh.geometry.dispose(); this.map.dispose(); this.mapMat.dispose(); this.r.dispose(); }
}
