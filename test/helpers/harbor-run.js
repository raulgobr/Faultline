import {Arena} from '../../src/game/arena.js'
import {Response} from '../../src/game/response.js'
import {buildUnit} from '../../src/game/fleet.js'
import {ferryOver} from '../../src/game/landing-craft.js'
import {stepSize as dt} from '../../src/game/physics.js'
import {quat,vec} from '../../src/game/common.js'

const health={patrol:75,apc:160,tank:240,engine:95,truck:130}

// The whole city with a player at `eye` who looks along `dir`, stars that stay
// as they are and nobody on the way but the units that a test calls. Cars are
// cleared from the streets, so the way ashore is free.
export function harborRun(t,{eye=[0,1.7,150],dir=[0,0,-1],level=2}={}){
  const cues=[]
  let arena=null
  arena=new Arena('free',(kind,p,size,to,obj)=>{
    cues.push({kind,at:arena?.time??0,obj})
    arena?.response?.event(kind,p,size)
  })
  // Hooks live as long as the test file. Through the people it names, the list
  // would keep every city of the file in memory.
  t.after(()=>{cues.length=0;arena.dispose()})
  const player={eye:vec(...eye),dir:vec(...dir),yaw:0,velocity:vec(),flying:false,arrival:0,vanished:false}
  const response=arena.response=new Response(arena,player)
  arena.trafficGrid.player=player
  Object.assign(response,{level,points:800,coolAt:1e9,since:0,advance:1e9,dispatch:1e9,nextFire:1e9})
  for(const car of [...arena.cars])arena.remove(car)
  const step=()=>arena.step(dt,{origin:player.eye,dir:player.dir})
  const run=(seconds,watch)=>{
    for(let i=Math.round(seconds/dt);i>0;i--){
      step()
      if(watch?.())return true
    }
    return false
  }
  // What Response.deploy does once the harbour has to help. A target that is off
  // the streets arrives as a plain place, see streetTarget() in corridor.js.
  const call=(kind,target=vec(0,0,140))=>{
    const u=buildUnit(kind)
    Object.assign(u,{military:true,maxHp:health[kind],hp:health[kind],v:vec(),speed:0,age:0,fired:0,burst:0,
      stopped:false,cooldown:9,site:target.clone(),p:vec(),q:quat(),order:++response.serial})
    if(!ferryOver(arena,u,{x:target.x,z:target.z}))return null
    arena.objects.push(u)
    arena.physics.attach(u,true)
    response.units.push(u)
    return u
  }
  run(3*dt)
  return {arena,player,response,cues,run,call}
}
// Height of the wheels.
export const foot=u=>u.p.y-u.s.y*.5
// Metres that a vehicle has got inland from the edge of the slip.
export const inland=(u,slip)=>(u.p.x-slip.x)*slip.dx+(u.p.z-slip.z)*slip.dz
