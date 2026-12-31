import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {CORNER,modelList,openModels} from '../../src/game/model-file.js'

const folder=new URL('../../src/assets/models/',import.meta.url)
// Every shape in the baked files, by name, without unpacking them.
export function bakedShapes(){
  const all=new Map()
  if(existsSync(folder))for(const file of readdirSync(folder).sort())if(file.endsWith('.bin'))
    for(const shape of modelList(new Uint8Array(readFileSync(new URL(file,folder)))).list.shapes)all.set(shape.name,{...shape,set:file.slice(0,-4)})
  return all
}
export const bakedSets=()=>existsSync(folder)?readdirSync(folder).filter(f=>f.endsWith('.bin')).map(f=>f.slice(0,-4)):[]
export const bakedFile=set=>new Uint8Array(readFileSync(new URL(set+'.bin',folder)))
// The shapes of baked files as geometry() has the others: position and
// normal of every corner, eight numbers each with the last two empty, in the unit box.
// Without names it reads the plain shapes of all sets, with names everything
// in those sets, close-ups included.
export async function bakedMeshes(...wanted){
  const all={},named=wanted.filter(set=>typeof set==='string'),close=wanted.length>0
  for(const set of bakedSets())if(!named.length||named.includes(set)){
    const {shapes,corners,indices}=await openModels(bakedFile(set)),view=new DataView(corners.buffer,corners.byteOffset,corners.byteLength)
    for(const {name,at,first,length,range} of shapes)if(close||!name.endsWith('+')){
      const mesh=all[name]=new Float32Array(length*8)
      for(let i=0;i<length;i++){
        const from=(at+indices[first+i])*CORNER,packed=view.getInt32(from+8,true)
        for(let k=0;k<3;k++){
          mesh[i*8+k]=view.getInt16(from+k*2,true)/32767*range
          mesh[i*8+3+k]=(packed<<22-k*10>>22)/511
        }
      }
    }
  }
  return all
}
