import {writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {FAR,join,mountains} from './shape.mjs'
import {biomes,finish,finishFar} from './finish.mjs'
import {relief} from './picture.mjs'
import {pack,unpack} from '../../src/game/terrain-file.js'
import {STEP,GRID,GRAIN} from '../../src/game/terrain.js'

const FAR_GRAIN=1/4                 // metres, see src/game/terrain-far.js

// Makes src/game/terrain-data.js and terrain-far.js: node tools/terrain/bake.mjs [--look=folder]
const look=process.argv.find(a=>a.startsWith('--look='))?.slice(7)
const {sheet,far}=mountains(console.log),kind=finish(sheet)
finishFar(far)
join(far,sheet)
// Only the part that the game knows.
const crop=(from,make)=>{
  const out=new Int32Array(GRID.wide*GRID.deep),i0=(GRID.left-sheet.left)/STEP,j0=(GRID.top-sheet.top)/STEP
  if(!Number.isInteger(i0)||!Number.isInteger(j0))throw Error('The grids do not fit')
  for(let j=0;j<GRID.deep;j++)for(let i=0;i<GRID.wide;i++)out[j*GRID.wide+i]=make(from[(j+j0)*sheet.wide+i+i0])
  return out
}
function write(name,wide,parts){
  const lines=['// Written by tools/terrain/bake.mjs. Do not edit: change the tool and run it again.']
  for(const [key,values] of Object.entries(parts)){
    const text=pack(values,wide),back=unpack(text,values.length,wide)
    if(back.some((v,i)=>v!==values[i]))throw Error(key+' does not come back as it was')
    console.log(key,Math.round(text.length/1024)+' KB')
    lines.push('export const '+key+"='"+text+"'")
  }
  writeFileSync(fileURLToPath(new URL('../../src/game/'+name,import.meta.url)),lines.join('\n')+'\n')
}
const heights=crop(sheet.h,v=>Math.round(v/GRAIN)),kinds=crop(kind,v=>v)
const distant=Int32Array.from(far.h,v=>Math.round(v/FAR_GRAIN)),distantKinds=Int32Array.from(biomes(far,1.55))
write('terrain-data.js',GRID.wide,{HEIGHTS:heights,BIOMES:kinds})
write('terrain-far-data.js',FAR.wide,{FAR_HEIGHTS:distant,FAR_BIOMES:distantKinds})
if(look){
  const tint=[[40,70,95],[205,190,140],[120,140,70],[46,74,40],[140,134,126],[232,236,242],[200,165,80],[150,150,146]]
  relief(look+'/land-far.png',far,i=>tint[distantKinds[i]])
  relief(look+'/land.png',{h:Float32Array.from(heights,v=>v*GRAIN),wide:GRID.wide,deep:GRID.deep,cell:STEP},i=>tint[kinds[i]])
}
