// Greyrock Quarry: every model once plain and once as close-up.
//   node tools/models/bake.mjs quarry     writes src/assets/models/quarry.bin
//   node tools/models/quarry.mjs          rewrites the boxes in src/game/areas/quarry-models.js
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import * as kit from './kit.mjs'
import * as rock from './quarry-rock.mjs'
import * as truck from './quarry-truck.mjs'
import * as digger from './quarry-digger.mjs'
import * as machines from './quarry-machines.mjs'
import * as cement from './quarry-cement.mjs'

const models={...rock,...truck,...digger,...machines,...cement}
const names=Object.keys(models).filter(name=>/^qr[A-Z]/.test(name)).sort()
const round=x=>Math.round(x*1000)/1000
// The box of a shape is that of its plain version.
function box(name){
  const {p,s}=kit.bounds(models[name](false).parts)
  return {p:p.map(round),s:s.map(x=>Math.max(.004,round(x)))}
}
export default function*(){
  for(const name of names)for(const fine of [false,true])
    yield {name:fine?name+'+':name,box:box(name),parts:kit.gather(models[name](fine).parts),shade:{reach:fine?.6:1,strength:.85}}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const file=new URL('../../src/game/areas/quarry-models.js',import.meta.url),text=readFileSync(file,'utf8')
  const rows=names.map(name=>{const {p,s}=box(name);return `  ${name}:[${[...p,...s]}]`})
  writeFileSync(file,text.replace(/QUARRY=\{[^}]*\}/,`QUARRY={\n${rows.join(',\n')}\n}`))
}
