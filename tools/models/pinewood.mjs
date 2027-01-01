// Pinewood, the timber town: every shape once plain and once as close-up.
//   node tools/models/bake.mjs pinewood     writes src/assets/models/pinewood.bin
// and the boxes of the shapes in src/game/areas/pinewood-models.js with it.
import {readFileSync,writeFileSync} from 'node:fs'
import * as kit from './kit.mjs'
import {F} from './west-parts.mjs'
import * as logs from './pinewood-logs.mjs'
import * as mill from './pinewood-mill.mjs'
import * as cabin from './pinewood-cabin.mjs'
import * as camp from './pinewood-camp.mjs'
import * as town from './pinewood-town.mjs'
import * as ground from './pinewood-ground.mjs'

const models={...logs,...mill,...cabin,...camp,...town,...ground}
// Shapes are called like the function that builds them. Helpers have other names.
const names=Object.keys(models).filter(name=>/^pine[A-Z]/.test(name)).sort()
const round=x=>Math.round(x*1000)/1000
// The box of a shape is that of its plain version.
function box(name){
  const {p,s}=kit.bounds(models[name](false).parts)
  return {p:p.map(round),s:s.map(x=>Math.max(.004,round(x)))}
}
// Only grained finishes and bark ask for the texture axes. Without them the file
// is a good third smaller.
const GRAIN=new Set([F.OWN,F.WOOD,F.WOOD_TINT,F.ROPE,F.LEATHER])
const packed=parts=>kit.gather(parts).map(([f,mesh])=>[f,GRAIN.has(f)?mesh:{v:mesh.v.map(v=>[...v.slice(0,6),0,0])}])
function writeTable(){
  const file=new URL('../../src/game/areas/pinewood-models.js',import.meta.url),text=readFileSync(file,'utf8')
  const rows=names.map(name=>{const {p,s}=box(name);return `  ${name}:[${[...p,...s]}]`})
  writeFileSync(file,text.replace(/PINE=\{[^}]*\}/,`PINE={\n${rows.join(',\n')}\n}`))
}
export default function*(){
  writeTable()
  for(const name of names)for(const fine of [false,true])
    yield {name:fine?name+'+':name,box:box(name),parts:packed(models[name](fine).parts),shade:{reach:fine?.5:.9,strength:.9}}
}
