// Check what survives a closed city while its renderer stays available.
// Run once per checkout, in separate processes to keep the heaps independent.
//   node --max-old-space-size=512 --expose-gc tools/sim/restart.mjs [checkout]
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

if(!globalThis.gc)throw Error('Start node with --expose-gc to check a restart')
if(process.argv[2])process.chdir(process.argv[2])
const load=name=>import(pathToFileURL(resolve('tools/sim',name)))
const {Game}=await load('soak-city.mjs')
await Game.ready()
const game=new Game()
const heap=()=>Math.round(process.memoryUsage().heapUsed/2**20)

function visit(){
  // The first step draws a frame while part of the shore is still loading.
  game.open(['power'])
  game.step()
  const {arena,player,fx}=game
  const sample={arena,player,fx,city:arena.city,tower:arena.city.towers[0],bridge:arena.bridges[1],
    car:arena.cars[0],mobile:arena.garage[0],physics:arena.physics,crowd:arena.crowd,craters:arena.craters}
  const refs=[...Object.entries(sample),...arena.systems.map(o=>[o.name,o])]
    .map(([name,value])=>[name,new WeakRef(value)])
  const beforeMiB=heap()
  game.close()
  return {refs,beforeMiB}
}

const {refs,beforeMiB}=visit()
// A WeakRef is guaranteed to survive the turn in which it was created.
for(let i=0;i<4;i++){
  await new Promise(setImmediate)
  globalThis.gc()
}
if(!game.renderer)throw Error('Expected the renderer to outlive the city')
const retained=refs.filter(([,ref])=>ref.deref()).map(([name])=>name)
console.log(JSON.stringify({beforeMiB,afterMiB:heap(),watched:refs.length,retained}))
if(retained.length)process.exitCode=1
