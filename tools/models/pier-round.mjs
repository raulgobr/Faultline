// node tools/models/pier-round.mjs [from] [to]
// Runs after `bake.mjs pier` and rounds the corners of the baked file: places to a
// quarter of a millimetre, normals to a hundredth, shade to steps of eight. Nobody can
// see it, but the low bits become equal and the file packs a seventh smaller. Shade stops
// at FLOOR: below it the finishes put dirt on a surface, and the fair is kept clean.
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {deflateRawSync,inflateRawSync} from 'node:zlib'
import {CORNER,join,modelList,split} from '../../src/game/model-file.js'

const GRID=.00026,NORMAL=4,SHADE=8,OPEN=252,FLOOR=200
const own=fileURLToPath(new URL('../../src/assets/models/pier.bin',import.meta.url)),[from=own,to=from]=process.argv.slice(2)
const nearest=(x,step)=>Math.round(x/step)*step

// The widest step of 1, 2, 4 … that stays inside the grid along a side of `size` metres.
function stepFor(size,range){
  let step=1
  while(size*range/32767*step*2<=GRID)step*=2
  return step
}
// What pointed along an axis still does.
const component=(n,at)=>{const x=n<<22-at>>22;return Math.abs(x)>=510?x:Math.max(-511,Math.min(511,nearest(x,NORMAL)))}

const bytes=readFileSync(from),{list,body}=modelList(bytes),raw=inflateRawSync(body),corners=join(raw.subarray(0,list.corners),CORNER)
const view=new DataView(corners.buffer,corners.byteOffset,corners.byteLength)
for(const shape of list.shapes){
  const steps=shape.size.map(s=>stepFor(s,shape.range))
  for(let i=0;i<shape.count;i++){
    const o=(shape.at+i)*CORNER,n=view.getUint32(o+8,true)
    steps.forEach((step,k)=>view.setInt16(o+k*2,Math.max(-32767,Math.min(32767,nearest(view.getInt16(o+k*2,true),step))),true))
    view.setUint8(o+7,view.getUint8(o+7)>=OPEN?255:Math.max(FLOOR,nearest(view.getUint8(o+7),SHADE)))
    view.setUint32(o+8,(component(n,0)&1023|(component(n,10)&1023)<<10|(component(n,20)&1023)<<20|n&3<<30)>>>0,true)
  }
}
const packed=deflateRawSync(Buffer.concat([split(corners,CORNER),raw.subarray(list.corners)]),{level:9,memLevel:9})
writeFileSync(to,Buffer.concat([bytes.subarray(0,bytes.length-body.length),packed]))
console.log(Math.round(bytes.length/1024)+' KB -> '+Math.round((bytes.length-body.length+packed.length)/1024)+' KB')
