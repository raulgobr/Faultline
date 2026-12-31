import assert from 'node:assert/strict'
import {Arena} from '../../src/game/arena.js'
import {Crowd} from '../../src/game/crowd.js'
import {Player} from '../../src/game/player.js'
import {Response} from '../../src/game/response.js'
import {stepSize as dt} from '../../src/game/physics.js'
import {board,drive} from '../../src/game/pilot.js'
import {rot,vec} from '../../src/game/common.js'

// A city with a player at the wheel. `keys` are held down, `run` lets time pass.
export function town(t,{crowd=false,response=false,traffic=false}={}){
  const events=[],arena=new Arena('free',(kind,p,size,dir,obj)=>{
    events.push({kind,obj})
    arena.crowd?.event?.(kind,p,size,dir,obj)
  })
  t.after(()=>arena.dispose())
  const player=new Player(),keys=new Set()
  if(response)arena.response=new Response(arena,player)
  if(crowd){
    arena.crowd=new Crowd(arena)
    while(arena.crowd.people.length)arena.crowd.remove(arena.crowd.people.length-1)
  }
  // Nobody else on the road, unless the test is about them.
  if(!traffic)for(const car of arena.cars.filter(c=>c.speed))arena.remove(car)
  const input={held:k=>keys.has(k),consumeFire:()=>false,stickX:0,stickY:0}
  const step=()=>{
    arena.step(dt,player.craft?drive(arena,player,input,dt):{origin:player.eye,dir:player.dir,weapon:0,fire:false,rate:1})
    arena.crowd?.step(dt,player.eye,player)
  }
  const run=(seconds,held='',each)=>{
    keys.clear()
    for(const k of held.split(' '))if(k)keys.add(k)
    for(let i=0;i<Math.round(seconds/dt);i++){
      step()
      if(each?.()===false)return
    }
  }
  return {arena,player,events,run,count:kind=>events.filter(e=>e.kind===kind).length}
}
// Put a parked car on a free stretch of road, facing along it, and get in.
export function atTheWheel(world,kind='car',{x=3,z=20,yaw=0,speed=0}={}){
  const {arena,player}=world
  const car=arena.cars.find(c=>c.kind===kind&&!c.speed&&!c.active&&!c.deck)
  assert.ok(car,'a parked '+kind)
  car.p.set(x,car.s.y*.5+.03,z)
  car.q.copy(rot(0,yaw))
  arena.physics.guides.touch(car)
  car.body.setTranslation(car.p,true)
  car.body.setRotation(car.q,true)
  stand(player,car)
  assert.ok(board(arena,player),'in the '+kind)
  if(speed)launch(car,speed)
  return car
}
// At speed from one moment to the next, which is not a collision.
export function launch(car,speed){
  car.body.setLinvel(vec(0,0,-speed).applyQuaternion(car.q),true)
  car.tyres.expected.copy(car.body.linvel())
}
export const stand=(player,o)=>{
  player.flying=false
  player.eye.set(-(o.s.x*.5+1),0,0).applyQuaternion(o.q).add(o.p).setY(1.72)
}
export const flat=o=>{const v=o.body.linvel();return Math.hypot(v.x,v.z)}
export const upright=o=>vec(0,1,0).applyQuaternion(o.q).y
