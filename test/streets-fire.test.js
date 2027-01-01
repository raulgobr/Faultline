import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {streetAt} from '../src/game/street-net.js'
import {laneCentre} from '../src/game/road-course.js'
import {carOf} from '../src/game/traffic.js'
import {join} from '../src/game/newcomers.js'
import {createWildfire} from '../src/game/wildfire.js'
import {vec} from '../src/game/common.js'

await Physics.ready()

// The farm road, z=-1008 between Fernhill (x=412) and Goldfield (x=596), with woods that
// burn on its north side from x=480 to x=530. The flames themselves are a stand-in.
test('nobody drives into a burning wood: the road is shut, and opens again after the fire',t=>{
  const arena=new Arena('free',()=>{},false,{areas:['hills','goldfield']}),player=new Player()
  t.after(()=>arena.dispose())
  player.eye.set(505,20,-960)
  arena.trafficGrid.player=player
  arena.trafficGrid.around.waiting.length=0
  arena.trafficGrid.inflow={next:Infinity,gates:[]}
  for(const car of [...arena.cars])if(car.speed)arena.remove(car)
  const fire=arena.wildfire={burning:40,plumes:{list:[{p:vec(505,8,-1040),wide:40,strength:20}]},
    heat:(x,z)=>x>480&&x<530&&z<-1018&&z>-1060?.9:0}
  const step=()=>arena.step(1/60,{origin:player.eye,dir:vec(0,0,-1)})
  for(let i=0;i<60;i++)step()
  const cars=[[1,402],[1,388],[-1,640],[-1,655]].map(([sign,x],n)=>{
    const plan={kind:'car',paint:0x8d969b,serial:7400+n,axis:1,sign,street:streetAt(1,-18),speed:9.5,x,z:0}
    plan.z=laneCentre(plan)
    const car=carOf(plan,arena.trafficGrid)
    join(arena,car)
    return car
  })
  const into=new Set()
  for(let i=0;i<60*25;i++){
    step()
    for(const car of cars)if(Math.abs(car.p.z+1008)<8&&car.p.x>484&&car.p.x<526)into.add(car)
  }
  assert.equal(into.size,0,'somebody has driven past the flames')
  assert.ok(arena.alarm.zones.some(z=>Math.hypot(z.x-505,z.z+1008)<30&&z.full>40&&z.smoke),'the road is shut')
  assert.ok(cars.every(car=>!car.active)&&cars.some(car=>car.tries||car.nerve||car.sign!==(car.serial<7402?1:-1)),'they have stopped or turned round')
  fire.burning=0
  fire.plumes.list.length=0
  for(let i=0;i<60*5;i++)step()
  assert.equal(arena.alarm.zones.length,0,'the road is open again')
  // Those who waited there are out of the way, whatever each of them has done.
  for(const car of cars)arena.remove(car)
  step()
  const plan={kind:'car',paint:0x28425e,serial:7410,axis:1,sign:1,street:streetAt(1,-18),speed:10,x:440,z:0}
  plan.z=laneCentre(plan)
  const last=carOf(plan,arena.trafficGrid)
  join(arena,last)
  for(let i=0;i<60*12;i++)step()
  assert.ok(last.p.x>526,`the next one has come to ${last.p.x.toFixed(0)}`)
})

test('a spark beside the farm road is enough: the real fire shuts it, and rain or water opens it again',t=>{
  const arena=new Arena('free',()=>{},false,{areas:['hills','goldfield']}),player=new Player()
  t.after(()=>arena.dispose())
  player.eye.set(505,20,-960)
  arena.trafficGrid.player=player
  const fire=arena.wildfire=createWildfire(arena,player),shut=()=>arena.alarm.zones.some(z=>z.smoke&&z.z===-1008&&Math.abs(z.x-505)<100)
  const run=(seconds,until)=>{
    for(let i=0;i<60*seconds&&!until?.();i++){
      arena.step(1/60,{origin:player.eye,dir:vec(0,0,-1)})
      fire.step(1/60)
    }
  }
  run(1)
  assert.ok(!shut())
  assert.ok(fire.ignite(vec(505,0,-1030),12)>0,'the verge burns')
  run(20,shut)
  assert.ok(shut(),'the road is shut')
  for(let x=380;x<640;x+=10)fire.douse(vec(x,0,-1030),60)
  run(6)
  assert.ok(!fire.burning&&!shut(),`${fire.burning} squares still burn`)
})
