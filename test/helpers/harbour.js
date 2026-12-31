import {Arena} from '../../src/game/arena.js'
import {Physics,stepSize as dt} from '../../src/game/physics.js'
import {Player} from '../../src/game/player.js'
import {QUAY} from '../../src/game/vessels.js'
import {sideAt} from '../../src/game/hull-mesh.js'
import {drive} from '../../src/game/pilot.js'

await Physics.ready()

// Places of the boats in arena.boats, see `vessels` in boats.js.
export const [FERRY,LAUNCH,TUG]=[0,1,2],[FREIGHTER,CUTTER,MOTORBOAT]=[4,5,6]
// The harbour with somebody in it who can hold keys down.
export function harbour(t){
  const cues=[],arena=new Arena('free',(kind,p,size,dir,obj)=>cues.push({kind,p,size,obj}))
  t.after(()=>arena.dispose())
  const player=new Player(),keys=new Set()
  const input={held:k=>keys.has(k),consumeFire:()=>keys.has('Fire'),stickX:0,stickY:0}
  player.eye.set(0,120,0)
  arena.trafficGrid.player=player
  const run=(seconds,held='',each=null)=>{
    keys.clear()
    for(const k of held.split(' '))if(k)keys.add({W:'KeyW',S:'KeyS',A:'KeyA',D:'KeyD'}[k]??k)
    for(let i=Math.round(seconds/dt);i>0;i--){
      arena.step(dt,player.craft?drive(arena,player,input,dt):{origin:player.eye,dir:player.dir})
      if(each?.()===false)break
    }
  }
  run(dt)
  const board=i=>{
    const boat=arena.boats[i],land=boat.p.z<QUAY+12&&boat.p.z>QUAY
    if(boat.moored&&boat.course.alongZ)player.eye.set(boat.p.x-7,2,boat.p.z)
    else player.eye.set(boat.p.x,land?2:boat.p.y+7,boat.p.z-(land?boat.s.z*.5+3:0))
    player.action('KeyZ',arena,{notify(){}})
    return boat
  }
  return {arena,player,cues,run,board}
}
// Puts a boat somewhere else in the harbour, at rest or under way.
export function moveTo(boat,x,z,yaw,speed=0){
  boat.p.x=x
  boat.p.z=z
  boat.yaw=yaw
  boat.v.set(Math.cos(yaw)*speed,0,-Math.sin(yaw)*speed)
  boat.push.set(0,0,0)
}
export const speedOf=boat=>Math.hypot(boat.v.x,boat.v.z)
// Points along both sides of the hull, where it is widest.
export function outline(boat){
  const cos=Math.cos(boat.yaw),sin=Math.sin(boat.yaw),out=[]
  for(let u=-.49;u<=.49;u+=.07)for(const side of [-1,1]){
    const x=u*boat.s.x,z=side*sideAt(x,boat.s.x,boat.s.z,boat.oval)
    out.push([boat.p.x+cos*x+sin*z,boat.p.z-sin*x+cos*z])
  }
  return out
}
