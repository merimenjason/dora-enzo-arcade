const zlib=require('zlib');
const crc=b=>{let c,r=-1;for(const v of b){c=(r^v)&255;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;r=(r>>>8)^c}return(r^-1)>>>0};
const chunk=(t,d)=>{const b=Buffer.concat([Buffer.from(t),d]),l=Buffer.alloc(4),c=Buffer.alloc(4);l.writeUInt32BE(d.length);c.writeUInt32BE(crc(b));return Buffer.concat([l,b,c])};
module.exports=(B,s=1,bg)=>{const w=B.w*s,h=B.h*s,r=Buffer.alloc((w*4+1)*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=B.d[(y/s|0)*B.w+(x/s|0)]||bg||0;r.writeUInt32LE(v>>>0,y*(w*4+1)+1+x*4)}
 const H=Buffer.alloc(13);H.writeUInt32BE(w);H.writeUInt32BE(h,4);H[8]=8;H[9]=6;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',H),chunk('IDAT',zlib.deflateSync(r)),chunk('IEND',Buffer.alloc(0))])};
