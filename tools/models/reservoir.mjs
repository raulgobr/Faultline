// Stillwater Dam: its railing, lamps and winches, the windows and the door in the wall,
// and what stands in the power house. Every model once plain and once as close-up.
//   node tools/models/bake.mjs reservoir     writes src/assets/models/reservoir.bin
// and the boxes of the shapes in src/game/reservoir-models.js with it.
import {readFileSync,writeFileSync} from 'node:fs'
import * as kit from './kit.mjs'
import {F} from './west-parts.mjs'
import * as hall from './reservoir-hall.mjs'
import * as crest from './reservoir-crest.mjs'

const models={...hall,...crest},names=Object.keys(models).filter(name=>/^dam[A-Z]/.test(name)).sort()
const round=x=>Math.round(x*1000)/1000
// The box of a shape is that of its plain version.
function box(name){
  const {p,s}=kit.bounds(models[name](false).parts)
  return {p:p.map(round),s:s.map(x=>Math.max(.004,round(x)))}
}
// Only grained finishes ask for the way in which they were drawn.
const GRAIN=new Set([F.WOOD,F.WOOD_TINT,F.ROPE,F.LEATHER])
const packed=parts=>kit.gather(parts).map(([f,mesh])=>[f,GRAIN.has(f)?mesh:{v:mesh.v.map(v=>[...v.slice(0,6),0,0])}])
function writeTable(){
  const file=new URL('../../src/game/reservoir-models.js',import.meta.url),text=readFileSync(file,'utf8')
  const rows=names.map(name=>{const {p,s}=box(name);return `  ${name}:[${[...p,...s]}]`})
  writeFileSync(file,text.replace(/BOXES=\{[^}]*\}/,`BOXES={\n${rows.join(',\n')}\n}`))
}
export default function*(){
  for(const name of names)for(const fine of [false,true])
    yield {name:fine?name+'+':name,box:box(name),parts:packed(models[name](fine).parts),shade:{reach:fine?.45:.9,strength:.9}}
  writeTable()
}
