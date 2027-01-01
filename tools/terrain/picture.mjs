import {deflateSync} from 'node:zlib'
import {writeFileSync} from 'node:fs'
// A small writer for PNG pictures, to look at the land from above.
const table=Int32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?-306674912^n>>>1:n>>>1;return n})
function crc(b){let c=-1;for(const v of b)c=table[(c^v)&255]^c>>>8;return (c^-1)>>>0}
function chunk(name,data){
  const out=Buffer.alloc(12+data.length)
  out.writeUInt32BE(data.length,0)
  out.write(name,4,'latin1')
  data.copy(out,8)
  out.writeUInt32BE(crc(out.subarray(4,8+data.length)),8+data.length)
  return out
}
export function writePicture(file,wide,deep,rgb){
  const rows=Buffer.alloc(deep*(wide*3+1))
  for(let j=0;j<deep;j++)Buffer.from(rgb.buffer,rgb.byteOffset+j*wide*3,wide*3).copy(rows,j*(wide*3+1)+1)
  const head=Buffer.alloc(13)
  head.writeUInt32BE(wide,0);head.writeUInt32BE(deep,4);head[8]=8;head[9]=2
  writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]))
}
// Light from the north-west, colours by height, slope and water.
export function relief(file,{h,wide,deep,cell},paint=null){
  const rgb=new Uint8Array(wide*deep*3)
  for(let j=0,i=0;j<deep;j++)for(let k=0;k<wide;k++,i++){
    const w=h[j*wide+Math.max(0,k-1)],e=h[j*wide+Math.min(wide-1,k+1)],n=h[Math.max(0,j-1)*wide+k],s=h[Math.min(deep-1,j+1)*wide+k]
    const gx=(w-e)/(2*cell),gz=(n-s)/(2*cell),l=1/Math.hypot(gx,1,gz),light=Math.max(0,(-.55*gx+.62-.55*gz)*l/.95),y=h[i],steep=Math.hypot(gx,gz)
    let c=paint?paint(i,y,steep):y<-3.6?[40,70,95]:steep>.9?[135,130,122]:y>250?[215,220,228]:[70+y*.25,96+y*.12,52+y*.2]
    if(y>=-3.6)c=c.map(v=>v*(.25+.95*light))
    for(let q=0;q<3;q++)rgb[i*3+q]=Math.max(0,Math.min(255,c[q]))
  }
  writePicture(file,wide,deep,rgb)
}
