// What loading a city costs, stage by stage, with no browser and no graphics.
//   node --max-old-space-size=900 tools/sim/load.mjs [--areas] [--rounds=2]
// With the budget of every district instead of what is built there so far:
//   node --import ./tools/sim/stand-in.mjs tools/sim/load.mjs --areas
// The first round compiles, so the last one counts.
import {performance} from 'node:perf_hooks'
import {Physics} from '../../src/game/physics.js'
import {Arena} from '../../src/game/arena.js'
import {Player} from '../../src/game/player.js'
import {Crowd} from '../../src/game/crowd.js'
import {Response} from '../../src/game/response.js'
import {Effects} from '../../src/game/effects.js'
import {createSystems} from '../../src/game/systems.js'
import {SceneBatches} from '../../src/game/render-scene.js'
import {BlockMap} from '../../src/render/block-map.js'
import {seeded} from '../../src/game/common.js'

const args=process.argv.slice(2),areas=args.includes('--areas')
const rounds=Number(args.find(a=>a.startsWith('--rounds='))?.split('=')[1]??2)
const dt=1/60
await Physics.ready()
for(let round=0;round<rounds;round++){
  Math.random=seeded(10987)
  const times={},stage=(name,work)=>{const from=performance.now(),result=work();times[name]=+(performance.now()-from).toFixed(0);return result}
  const player=new Player()
  const arena=stage('arena',()=>new Arena('free',()=>{},true,{areas}))
  let worst=0
  stage('colliders',()=>{
    let last=performance.now()
    for(const _ of arena.colliders()){const now=performance.now();worst=Math.max(worst,now-last);last=now}
  })
  times.slowestCollider=+worst.toFixed(1)
  arena.fx=new Effects()
  stage('crowd',()=>{arena.crowd=new Crowd(arena)})
  stage('response',()=>{arena.response=new Response(arena,player);createSystems(arena,player)})
  const step=()=>{
    arena.step(dt,{origin:player.eye,dir:player.dir,weapon:0,fire:false})
    arena.crowd.step(dt,player.eye,player)
  }
  stage('first step',step)
  stage('47 steps',()=>{for(let i=0;i<47;i++)step()})
  const scene=new SceneBatches(),view=player.view({fov:72,quality:'high'})
  view.aspect=2.04
  stage('scene setup',()=>scene.setup(arena))
  const draw=()=>scene.update(arena,{position:view.eye,quaternion:view.q,fov:72,aspect:2.04},'high',true,view)
  stage('crowd build',()=>arena.crowd.build(view))
  stage('first picture',draw)
  stage('second picture',draw)
  const map=stage('block map memory',()=>new BlockMap())
  stage('block map',()=>map.update(arena))
  const sent=[...Object.values(scene)].filter(b=>b?.lists).reduce((sum,b)=>sum+b.lists.reduce((n,l)=>n+l.count*64,0),0)
  if(round===rounds-1)console.log(JSON.stringify({areas,towers:arena.city.towers.length,props:arena.city.props.length,
    fixed:arena.city.fixed.length,people:arena.crowd.people?.length,cars:arena.cars.length,batchMB:+(sent/2**20).toFixed(1),
    heapMB:Math.round(process.memoryUsage().heapUsed/2**20),times}))
  arena.dispose()
}
