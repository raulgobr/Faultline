// Ironside Docks: every model once plain and once as close-up.
//   node tools/models/bake.mjs docks     writes src/assets/models/docks.bin
//   node tools/models/docks.mjs          rewrites the boxes in src/game/areas/docks-models.js
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import * as kit from './kit.mjs'
import * as boxes from './docks-boxes.mjs'
import * as machines from './docks-machines.mjs'
import * as cranes from './docks-cranes.mjs'
import * as sheds from './docks-sheds.mjs'

const models={...boxes,...boxes.marks,...machines,...cranes,...sheds}
// Shapes are called like the function that builds them. Helpers of these files
// start with one of the other words.
const names=Object.keys(models).filter(name=>/^(port|steel|crane|shed|quay|gate|mast)[A-Z]/.test(name)).sort()
const round=x=>Math.round(x*1000)/1000
// The box of a shape is that of its plain version.
function box(name){
  const {p,s}=kit.bounds(models[name](false).parts)
  return {p:p.map(round),s:s.map(x=>Math.max(.004,round(x)))}
}
export default function*(){
  for(const name of names)for(const fine of [false,true])
    yield {name:fine?name+'+':name,box:box(name),parts:kit.gather(models[name](fine).parts),shade:{reach:fine?.5:.9,strength:.9}}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const file=new URL('../../src/game/areas/docks-models.js',import.meta.url),text=readFileSync(file,'utf8')
  const rows=names.map(name=>{const {p,s}=box(name);return `  ${name}:[${[...p,...s]}]`})
  writeFileSync(file,text.replace(/DOCKS=\{[^}]*\}/,`DOCKS={\n${rows.join(',\n')}\n}`))
}
