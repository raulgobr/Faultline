// Fort Calder and Ironside Docks: every model once plain and once as close-up.
//   node tools/models/bake.mjs west     writes src/assets/models/west.bin
// and the boxes of the shapes in src/game/areas/west-models.js with it.
import {readFileSync,writeFileSync} from 'node:fs'
import * as kit from './kit.mjs'
import {F} from './west-parts.mjs'
import * as yard from './west-yard.mjs'
import * as camp from './west-camp.mjs'
import * as steel from './west-steel.mjs'
import * as works from './west-works.mjs'
import * as houses from './west-houses.mjs'
import * as masts from './west-masts.mjs'
import * as control from './west-control.mjs'
import {shaped} from '../../src/game/areas/fort-shapes.js'

const models={...yard,...camp,...steel,...works,...houses,...masts,...control}
// Shapes are called like the function that builds them. Helpers of these files
// start with one of the other words.
const names=Object.keys(models).filter(name=>/^fort[A-Z]/.test(name)).sort()
const round=x=>Math.round(x*1000)/1000
// The box of a shape is that of its plain version.
function box(name){
  const {p,s}=kit.bounds(models[name](false).parts)
  return {p:p.map(round),s:s.map(x=>Math.max(.004,round(x)))}
}
// Twins of shapes that the game builds by itself, see fort-shapes.js.
const own=name=>{const {p,s}=shaped(name,0,0,0,0,0);return {p:p.toArray(),s:s.toArray()}}
const twins={'fortSheet+':[houses.roofSheet,{p:[0,0,0],s:[houses.ROOF.wide,houses.ROOF.long,.1]}],
  'fortLattice+':[masts.mastPiece,own('fortLattice')],'fortDish+':[masts.dishPiece,own('fortDish')]}
// Only grained and twisted finishes ask for the way in which they were drawn.
// All others look at the place alone, and without the texture axes the file is
// a good third smaller.
const GRAIN=new Set([F.WOOD,F.WOOD_TINT,F.ROPE,F.LEATHER])
const packed=parts=>kit.gather(parts).map(([f,mesh])=>[f,GRAIN.has(f)?mesh:{v:mesh.v.map(v=>[...v.slice(0,6),0,0])}])
function writeTable(){
  const file=new URL('../../src/game/areas/west-models.js',import.meta.url),text=readFileSync(file,'utf8')
  const rows=names.map(name=>{const {p,s}=box(name);return `  ${name}:[${[...p,...s]}]`})
  writeFileSync(file,text.replace(/WEST=\{[^}]*\}/,`WEST={\n${rows.join(',\n')}\n}`))
}
export default function*(){
  for(const name of names)for(const fine of [false,true])
    yield {name:fine?name+'+':name,box:box(name),parts:packed(models[name](fine).parts),shade:{reach:fine?.5:.9,strength:.9},open:/^fort(Net|Fence)$/.test(name)}
  for(const [name,[make,box]] of Object.entries(twins))yield {name,box,parts:packed(make().parts),shade:{reach:.4,strength:.9}}
  writeTable()
}
