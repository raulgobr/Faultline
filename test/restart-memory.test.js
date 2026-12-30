import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setFlagsFromString} from 'node:v8'
import {runInNewContext} from 'node:vm'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {Crowd} from '../src/game/crowd.js'
import {Effects} from '../src/game/effects.js'
import {vec} from '../src/game/common.js'

setFlagsFromString('--expose_gc')
const collect=runInNewContext('gc')

// A run in a function of its own, so that no local variable holds the city.
function play(seconds){
  const fx=new Effects(),player=new Player()
  const arena=new Arena('free',(kind,p,size=1,dir=null,obj=null)=>{
    if(!arena.city)return
    fx.emit(kind,p,size,player.eye,dir,obj)
    arena.crowd?.event(kind,p,size,dir,obj)
    arena.response?.event(kind,p,size)
  })
  const crowd=arena.crowd=new Crowd(arena),response=arena.response=new Response(arena,player)
  arena.fx=fx
  const near=b=>Math.hypot(b.x-player.eye.x,b.z-player.eye.z)
  const tower=arena.city.towers.filter(b=>b.rows.length>9).reduce((a,b)=>near(b)<near(a)?b:a)
  const units=new Set()
  for(let i=0;i<seconds*60;i++){
    if(i<180&&i%60===30)arena.blast(vec(tower.x+(i/60-1.5)*tower.w*.4,3,tower.z+tower.d*.4),12)
    arena.step(dt,{origin:player.eye,dir:player.dir,weapon:0,fire:false})
    crowd.step(dt,player.eye,player)
    fx.step(dt,arena)
    for(const unit of response.units)units.add(unit.kind)
  }
  assert.ok(tower.rows.length<tower.floorsAtStart&&units.size,'the run brings down floors and calls responders')
  const left={arena,crowd,tower,towers:arena.city.towers,person:crowd.people[0],unit:response.units[0]}
  arena.dispose()
  return Object.entries(left).filter(e=>e[1]).map(([name,o])=>[name,new WeakRef(o)])
}

test('a destroyed city leaves nothing in memory after a restart',async()=>{
  await Physics.ready()
  const left=play(Number(process.env.SECONDS)||22)
  for(let i=0;i<5;i++){
    await new Promise(done=>setTimeout(done,10))
    collect()
  }
  assert.deepEqual(left.filter(([,ref])=>ref.deref()!==undefined).map(([name])=>name),[])
})
