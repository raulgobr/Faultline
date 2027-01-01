import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {drive} from '../src/game/pilot.js'
import {TAU} from '../src/game/common.js'
import {atTheWheel,upright} from './helpers/wheels.js'

// The two vehicles of their own that the timber town has.
await Physics.ready()

for(const [kind,name,least,most] of [['schoolbus','School bus',9,30],['harvester','Timber harvester',5,11]])test(`the ${name.toLowerCase()} can be taken and driven`,t=>{
  const arena=new Arena('free',()=>{},false,{areas:['pinewood']})
  t.after(()=>arena.dispose())
  const player=new Player(),keys=new Set(['KeyW'])
  const car=atTheWheel({arena,player},kind,{x:-900,z:-1008,yaw:-TAU/4})
  const input={held:k=>keys.has(k),consumeFire:()=>false,stickX:0,stickY:0},from=car.p.clone()
  const run=seconds=>{for(let i=0;i<seconds/dt;i++)arena.step(dt,drive(arena,player,input,dt))}
  run(5)
  assert.ok(player.craft?.obj===car&&player.craft.name===name)
  const pace=car.p.distanceTo(from)/5
  assert.ok(pace>least*.3&&player.craft.speed>least*.6&&player.craft.speed<most,`${pace} m/s, ${player.craft.speed}`)
  assert.ok(upright(car)>.97&&Math.abs(car.p.z-from.z)<4,'it keeps its lane')
})
