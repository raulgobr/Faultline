#!/usr/bin/env node
// Bakes the models of one set: node tools/models/bake.mjs <set> [--dry]
// tools/models/<set>.mjs has a default export, a generator that yields
//   {name, box:{p,s}, parts:[[FINISH.X, mesh], ...], against, shade, edge, open}
// (a part with a third entry, true, is paint: letters and stripes that shade nothing)
// and src/assets/models/<set>.bin is what the game loads. A name that ends in
// + is the close-up of the shape without it.
import {mkdirSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {model,pack} from './pack.mjs'

const here=dirname(fileURLToPath(import.meta.url)),set=process.argv[2]
if(!/^[a-z][a-z0-9-]*$/.test(set??'')){
  console.error('Usage: node tools/models/bake.mjs <set>')
  process.exit(2)
}
const {default:models}=await import('./'+set+'.mjs'),done=[],start=performance.now()
for await(const entry of models()){
  const m=entry.corners?entry:model(entry)      // some bring their corners ready made
  done.push(m)
  console.log(m.name.padEnd(26),String(m.index.length/3).padStart(7),'triangles',String(m.corners.length/16).padStart(7),'corners')
}
const bytes=pack(done)
if(!process.argv.includes('--dry')){
  const folder=join(here,'../../src/assets/models')
  mkdirSync(folder,{recursive:true})
  writeFileSync(join(folder,set+'.bin'),bytes)
}
console.log(set+':',done.length,'models,',done.reduce((n,m)=>n+m.index.length/3,0),'triangles,',(bytes.length/1024).toFixed(0),'KB,',
  ((performance.now()-start)/1000).toFixed(1),'s')
