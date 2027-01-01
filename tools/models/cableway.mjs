// The cable cars to the summit, their stations and what stands up there: every model
// once plain and once as close-up.
//   node tools/models/bake.mjs cableway     writes src/assets/models/cableway.bin
// and the boxes of the shapes in src/game/cableway-shapes.js with it.
import {readFileSync,writeFileSync} from 'node:fs'
import * as kit from './kit.mjs'
import {F} from './west-parts.mjs'
import * as cabin from './cableway-cabin.mjs'
import * as station from './cableway-station.mjs'
import * as summit from './cableway-summit.mjs'
import * as snow from './cableway-snow.mjs'

const models={...cabin,...station,...summit,...snow}
// Shapes are called like the function that builds them.
const names=Object.keys(models).filter(name=>/^cable[A-Z]/.test(name)).sort()
const round=x=>Math.round(x*1000)/1000
// The box of a shape is that of its plain version.
function box(name){
  const {p,s}=kit.bounds(models[name](false).parts)
  return {p:p.map(round),s:s.map(x=>Math.max(.004,round(x)))}
}
// Only grained and twisted finishes ask for the way in which they were drawn. Without
// the texture axes of all others the file is a good third smaller.
const GRAIN=new Set([F.WOOD,F.WOOD_TINT,F.ROPE,F.LEATHER])
const packed=parts=>kit.gather(parts).map(([f,mesh])=>[f,GRAIN.has(f)?mesh:{v:mesh.v.map(v=>[...v.slice(0,6),0,0])}])
function writeTable(){
  const file=new URL('../../src/game/cableway-shapes.js',import.meta.url),text=readFileSync(file,'utf8')
  const rows=names.map(name=>{const {p,s}=box(name);return `  ${name}:[${[...p,...s]}]`})
  writeFileSync(file,text.replace(/BOXES=\{[^}]*\}/,`BOXES={\n${rows.join(',\n')}\n}`))
}
// Inside a closed room everything lies deep in the shade, and the finishes would put
// grime on all of it.
const CLOSED={cableShell:{reach:.26,strength:.5}}
export default function*(){
  for(const name of names)for(const fine of [false,true])
    yield {name:fine?name+'+':name,box:box(name),parts:packed(models[name](fine).parts),shade:CLOSED[name]??{reach:fine?.45:.9,strength:.9}}
  writeTable()
}
