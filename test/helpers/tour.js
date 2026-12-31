import {caller,gap,route} from './visitor.js'
import {floorPlan} from '../../src/game/floor-plan.js'
import {H} from '../../src/game/common.js'

const UP=.63,DOWN=2.09      // middle of the first and of the second flight
const JOLT=.24              // metres of height within one step that would shake the picture

// From the landing of a storey into one of its rooms, door by door.
export function rooms(b,f){
  const plan=floorPlan(b),list=plan.rooms(f),{core}=plan
  const inside=(r,p)=>p.x>=r.x0-.2&&p.x<=r.x1+.2&&p.z>=r.z0-.2&&p.z<=r.z1+.2
  const hall=p=>Math.abs(p.x-core.x)<core.w/2&&Math.abs(p.z-core.z)<core.d/2
  const seen=new Set(),queue=[],ways=[]
  // Doors are listed by the rooms they belong to, seen from inside of them.
  for(const room of list)for(const door of room.doors)if(!door.street&&!seen.has(room)&&hall(door.p.clone().addScaledVector(door.dir,.5))){
    seen.add(room)
    queue.push({room,way:[{p:door.p,dir:door.dir.clone().negate()}]})
  }
  while(queue.length){
    const {room,way}=queue.shift()
    ways.push({room,way})
    for(const door of room.doors)if(!door.street){
      const beyond=door.p.clone().addScaledVector(door.dir,.5),other=list.find(r=>r!==room&&!seen.has(r)&&inside(r,beyond))
      if(other){seen.add(other);queue.push({room:other,way:[...way,{p:gap(plan,door),dir:door.dir}]})}
    }
  }
  return ways
}

// Somebody walks in from the street, up all the stairs, out onto the roof,
// into a room on the way down, and out into the street again. Returns where he
// got stuck, or null, and what the walk was like.
export function tour(index,{sprint=false}={}){
  const {arena,b,plan,him,start}=caller(index,{sprint}),{door}=plan,log={index,stuck:null,floors:0,roof:false,room:null,steps:0,jolt:0,low:Infinity}
  let height=him.eye.y
  const watch=()=>{
    log.steps++
    log.jolt=Math.max(log.jolt,Math.abs(him.eye.y-height))
    height=him.eye.y
  }
  const go=(x,z,name,near=.3)=>{
    if(him.to(x,z,near,900,watch))return true
    log.stuck=`${name} at ${him.eye.x.toFixed(2)} ${(him.feet-b.base).toFixed(2)} ${him.eye.z.toFixed(2)}`
    return false
  }
  const pass=({p,dir},name)=>go(p.x-dir.x*.6,p.z-dir.z*.6,'before '+name)&&go(p.x+dir.x*.6,p.z+dir.z*.6,'through '+name)
  const back=({p,dir},name)=>pass({p,dir:dir.clone().negate()},name)
  const walk=()=>{
    const doors=route(b),inn=door.p.clone().addScaledVector(door.dir,-1)
    if(!go(inn.x,inn.z,'the entrance'))return
    if(arena.inside?.tower!==b){log.stuck='not inside';return}
    if(!doors.every(d=>pass(d,'a door on the way to the stairs')))return
    const {stairs}=b.well,L=stairs.length,at=(u,v)=>{const p=stairs.point(u,v,0);return [p.x,p.z]}
    const level=(f,name)=>{
      if(Math.abs(him.feet-b.base-f*H)<.25)return true
      log.stuck=`${name}: at ${(him.feet-b.base).toFixed(2)} instead of ${f*H}`
      return false
    }
    const last=b.head?b.levels:b.levels-1
    for(let f=0;f<last;f++){
      if(!go(...at(.5,UP),'landing '+f)||!level(f,'landing '+f)||!go(...at(L-.5,UP),'first flight '+f)||!level(f+.5,'half landing '+f)||
        !go(...at(L-.5,DOWN),'turn '+f)||!go(...at(.5,DOWN),'second flight '+f))return
      log.floors=f+1
    }
    if(!level(last,'top'))return
    if(b.head){
      const {p,dir}=b.head.door
      if(!go(...at(.5,UP),'under the roof')||!go(p.x+dir.x*1.2,p.z+dir.z*1.2,'out onto the roof'))return
      if(Math.abs(him.feet-b.top)>.4){log.stuck='not on the roof';return}
      log.roof=true
      if(!go(...at(.5,UP),'back from the roof'))return
    }
    const visit=Math.min(last-1,5)
    for(let f=last-1;f>=0;f--){
      if(!go(...at(.5,DOWN),'top of flight '+f)||!go(...at(L-.5,DOWN),'down to half landing '+f)||!level(f+.5,'half landing '+f+' on the way down')||
        !go(...at(L-.5,UP),'turn down '+f)||!go(...at(.5,UP),'down to '+f)||!level(f,'landing '+f+' on the way down'))return
      if(f!==visit||f===0)continue
      const ways=rooms(b,f),{way,room}=ways[ways.length-1]
      if(!way.every(d=>pass(d,`a door on ${f}`)))return
      log.room=`${room.use} on ${f}, ${way.length} doors`
      if(![...way].reverse().every(d=>back(d,`a door back on ${f}`)))return
    }
    if(![...doors].reverse().every(d=>back(d,'a door on the way out')))return
    if(!pass(door,'the entrance on the way out')||!go(start.x,start.z,'out into the street'))return
    if(arena.inside)log.stuck='still inside'
  }
  walk()
  if(!log.stuck&&log.jolt>JOLT)log.stuck='a jolt of '+log.jolt.toFixed(2)+' m'
  arena.dispose()
  return log
}
