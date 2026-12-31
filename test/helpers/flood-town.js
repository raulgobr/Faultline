import {Arena} from '../../src/game/arena.js'
import {Crowd} from '../../src/game/crowd.js'
import {DRAIN,EBB} from '../../src/game/flood-wave.js'
import {Physics,stepSize as dt} from '../../src/game/physics.js'
import {Player} from '../../src/game/player.js'
import {Response} from '../../src/game/response.js'
import {createSystems} from '../../src/game/systems.js'

await Physics.ready()

// Broadway runs along x=0. The wave of these tests comes up it from the south.
export const STREET=0
export const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
// The middle island with somebody in it and a flood that can be wound forward. With
// `areas` it is the whole world.
export function town(t,{people=false,police=false,areas=false,eye=[STREET,1.7,30]}={}){
  const cues=[],arena=new Arena('free',(kind,p,size,dir,obj)=>{
    cues.push({kind,obj})
    arena.response?.event(kind,p,size)
  },false,{areas})
  t.after(()=>arena.dispose())
  const player=new Player()
  player.eye.set(...eye)
  player.flying=false
  arena.trafficGrid.player=player
  if(people)arena.crowd=new Crowd(arena)
  if(police)arena.response=new Response(arena,player)
  createSystems(arena,player)
  const {flood}=arena
  const run=(seconds,each)=>{
    for(let i=Math.round(seconds/dt);i>0;i--){
      arena.step(dt,{origin:player.eye,dir:player.dir})
      arena.crowd?.step(dt,player.eye,player)
      if(each?.()===false)break
    }
  }
  // To the moment when the front is `late` seconds past a place. The map of
  // arrival times is ready at once.
  const comeTo=(x,z,late)=>{
    if(!flood.active)flood.start({from:'south'})
    while(!flood.field.ready)flood.field.advance(4000)
    flood.time=flood.field.arrival(x,z)+late
    flood.ebb=flood.time+70
  }
  // The water runs off, in a quarter of the time.
  const drain=()=>{
    flood.ebb=flood.time
    run(2.5)
    flood.time=flood.ebb+DRAIN*.6
    run(3)
    flood.time=flood.ebb+DRAIN-1
    run(2.5)
    flood.time=flood.ebb+DRAIN+EBB
    run(1)
  }
  return {arena,player,flood,cues,comeTo,drain,run}
}
