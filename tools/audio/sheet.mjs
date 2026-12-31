// Usage: node tools/audio/sheet.mjs [pack|name[,name]] [--out=file.png] [--seed=11] [--columns=4]
// Paints recordings without a browser and shows them as one sheet of
// spectrograms, 20 Hz to 11 kHz on a log axis with the level on top of each.
// Prints peak, loudness, spectrum, the step at the end or at the seam of a loop,
// and the milliseconds that painting took. Names go row by row.
import {deflateSync} from 'node:zlib'
import {mkdirSync,writeFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {loops,oneShots,packs,paint} from '../../src/game/audio-textures.js'
import {reseed} from '../../src/game/audio-paint.js'
import {spectra,levels,bands,centroid} from './analysis.js'

const args=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>{const [k,v]=a.slice(2).split('=');return [k,v??true]}))
const wanted=process.argv.slice(2).find(a=>!a.startsWith('--'))
const all={...loops,...oneShots,...Object.assign({},...Object.values(packs))}
const names=wanted?wanted.split(',').flatMap(n=>packs[n]?Object.keys(packs[n]):[n]):Object.values(packs).flatMap(p=>Object.keys(p))
const COLUMNS=Number(args.columns||4),W=300,H=130,TOP=26,GAP=6
const rows=Math.ceil(names.length/COLUMNS),width=COLUMNS*(W+GAP)+GAP,height=rows*(H+TOP+GAP)+GAP
const image=Buffer.alloc(width*height*3,18)
const heat=[[0,0,4],[40,11,84],[101,21,110],[159,42,99],[212,72,66],[245,125,21],[250,193,39],[252,255,164]]
const shade=v=>{const x=Math.max(0,Math.min(.9999,v))*(heat.length-1),i=Math.floor(x);return heat[i].map((c,k)=>c+(heat[i+1][k]-c)*(x-i))}
const dot=(x,y,[r,g,b])=>{const k=3*(y*width+x);image[k]=r;image[k+1]=g;image[k+2]=b}
const db=x=>10*Math.log10(Math.max(x,1e-12))

function draw(cell,data,rate){
  const left=GAP+cell%COLUMNS*(W+GAP),top=GAP+Math.floor(cell/COLUMNS)*(H+TOP+GAP),size=rate>30000?2048:1024
  const s=spectra(data,data,rate,size,Math.max(64,Math.floor(data.length/W))),l=levels(data,data,rate)
  for(let x=0;x<W;x++){
    const frame=s.frames[Math.min(s.frames.length-1,Math.floor(x/W*s.frames.length))]??[],v=l.envelope[Math.floor(x/W*l.envelope.length)]??0
    const high=Math.round((TOP-2)*Math.max(0,1+db(v*v)/60))
    for(let y=0;y<high;y++)dot(left+x,top+TOP-2-y,[90,169,230])
    for(let y=0;y<H;y++){
      const lo=20*(11000/20)**(1-(y+1)/H),hi=20*(11000/20)**(1-y/H),first=Math.floor(s.bin(lo)),last=Math.max(first+1,Math.ceil(s.bin(hi)))
      let best=0
      for(let b=first;b<last;b++)best=Math.max(best,frame[b]||0)
      dot(left+x,top+TOP+y,shade((db(best)+88)/80))
    }
  }
  // Marks at 100 Hz and 1 kHz, and at every second.
  for(const hz of [100,1000]){const y=top+TOP+Math.round(H*(1-Math.log(hz/20)/Math.log(550)));for(let x=0;x<W;x+=8)dot(left+x,y,[255,255,255])}
  for(let t=1;t<data.length/rate;t++)for(let y=0;y<4;y++)dot(left+Math.floor(t*rate/data.length*W),top+TOP+H-1-y,[255,255,255])
  return {s,l}
}
function png(){
  const table=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^n>>>1:n>>>1;return n>>>0})
  const crc=b=>{let c=~0;for(const x of b)c=table[(c^x)&255]^c>>>8;return ~c>>>0}
  const chunk=(type,data)=>{const b=Buffer.alloc(12+data.length);b.writeUInt32BE(data.length);b.write(type,4);data.copy(b,8);b.writeUInt32BE(crc(b.subarray(4,8+data.length)),8+data.length);return b}
  const head=Buffer.alloc(13);head.writeUInt32BE(width);head.writeUInt32BE(height,4);head[8]=8;head[9]=2
  const raw=Buffer.alloc((width*3+1)*height)
  for(let y=0;y<height;y++)image.copy(raw,y*(width*3+1)+1,y*width*3,(y+1)*width*3)
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))])
}
let samples=0
names.forEach((name,cell)=>{
  const entry=all[name]
  if(!entry)throw Error('No recording '+name)
  reseed(Number(args.seed||11))
  const began=performance.now(),data=paint(entry),ms=performance.now()-began,n=data.length,{s,l}=draw(cell,data,entry.rate),b=bands(s)
  samples+=n*(entry.count||1)
  // How far the wave jumps at its ends, next to its own largest step. A seam
  // of more than 1 would click.
  let steepest=1e-9
  for(let i=1;i<n;i++)steepest=Math.max(steepest,Math.abs(data[i]-data[i-1]))
  const seam=(Math.abs(entry.count?data[n-1]:data[0]-data[n-1])/steepest).toFixed(2)
  console.log(name.padEnd(11),`${entry.seconds.toFixed(1)} s x${entry.count||1}`.padEnd(9),`${ms.toFixed(0)} ms`.padStart(6),
    `peak ${l.peak.toFixed(2)} rms ${db(l.rms**2).toFixed(1)}`,JSON.stringify(b),`centre ${centroid(s)}`,`${entry.count?'end':'seam'} ${seam}`,data.some(x=>!Number.isFinite(x))?'BROKEN':'')
})
console.log((samples/1e6).toFixed(2)+' million samples')
if(args.out){mkdirSync(dirname(resolve(args.out)),{recursive:true});writeFileSync(resolve(args.out),png())}
