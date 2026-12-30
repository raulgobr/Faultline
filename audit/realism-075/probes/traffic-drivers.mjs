// Supplement the original audit with the same Northbank opening hit, this
// time including active fire, witnesses and response. No renderer or audio.
import {Arena} from '../../../src/game/arena.js'
import {Physics,stepSize} from '../../../src/game/physics.js'
import {Player} from '../../../src/game/player.js'
import {Crowd} from '../../../src/game/crowd.js'
import {Response} from '../../../src/game/response.js'
import {Effects} from '../../../src/game/effects.js'
import {seeded} from '../../../src/game/common.js'

await Physics.ready()
const random=Math.random
Math.random=seeded(10987)
const p=new Player(),fx=new Effects()
p.eye.set(56,8,-345.125)
p.dir.set(0,-1,0)
const a=new Arena('free',(k,x,r,d,o)=>{
  fx.emit(k,x,r,p.eye,d,o)
  a.crowd?.event(k,x,r,d,o)
  a.response?.event(k,x,r)
})
try{
  a.fx=fx
  a.crowd=new Crowd(a)
  a.response=new Response(a,p)
  const fleet=a.cars.slice(),events=[],snapshots=[]
  const tracked=fleet.filter(c=>c.span&&c.driver)
  const prev=new Map(tracked.map(c=>[c,c.driver.state]))
  for(let n=0;n<420;n++){
    a.step(stepSize,{origin:p.eye,dir:p.dir,weapon:0,fire:n===0})
    a.crowd.step(stepSize,p.eye,p)
    fx.step(stepSize,a)
    a.score.tick(stepSize)
    for(const c of tracked)if(prev.get(c)!==c.driver.state){
      events.push({tick:n+1,id:c.serial,state:c.driver.state,cause:c.driver.cause})
      prev.set(c,c.driver.state)
    }
    if([60,180,300,420].includes(n+1)){
      snapshots.push({tick:n+1,vehicles:a.score.vehicles,civilianLosses:a.score.fatalities.civilian,
        trapped:a.score.trapped,accounted:fleet.filter(c=>c.driver?.state==='trapped').length,
        evacuated:a.score.evacuated})
    }
  }
  const drivers=tracked.filter(c=>c.active||c.wrecked).map(c=>({
    id:c.serial,state:c.driver.state,cause:c.driver.cause,occupied:c.occupied,driverDead:!!c.driver.dead,
    wrecked:!!c.wrecked,submerged:!!c.submerged,bodyRemoved:!c.body,cabinDamage:c.cabinDamage||0
  }))
  console.log(JSON.stringify({version:'0.7.5',seed:10987,simulationHz:60,steps:420,eye:p.eye.toArray(),
    direction:p.dir.toArray(),trackedVehicles:tracked.length,events,snapshots,drivers},null,2))
}finally{a.dispose();Math.random=random}
