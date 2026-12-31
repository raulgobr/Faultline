import {Player} from '../src/game/player.js'
import {floorPlan} from '../src/game/floor-plan.js'

export const stepSize=1/60,FEET=1.64
// A player on foot who holds W and turns towards the next point of a route.
export class Visitor{
  constructor(arena,at){
    this.arena=arena
    this.player=new Player()
    this.player.eye=at.clone()
    this.player.flying=false
    this.sprint=false
    this.worst=0
    this.keys=new Set(['KeyW'])
    this.input={stickX:0,stickY:0,held:k=>this.keys.has(k)}
  }
  get feet(){return this.player.eye.y-FEET}
  tick(){
    const before=this.player.eye.y
    this.keys[this.sprint?'add':'delete']('ShiftLeft')
    this.player.move(stepSize,this.input,this.arena)
    this.arena.trafficGrid.player=this.player
    const begun=performance.now()
    this.arena.indoors.step(stepSize)
    this.arena.physics.step()
    this.worst=Math.max(this.worst,performance.now()-begun)
    return this.player.eye.y-before
  }
  stand(steps){
    this.keys.delete('KeyW')
    for(let i=0;i<steps;i++)this.tick()
    this.keys.add('KeyW')
  }
  // Walks to a point on the floor plan. Returns false when he gets stuck.
  to(x,z,near=.3,limit=900){
    const {player}=this
    for(let i=0;i<limit;i++){
      const dx=x-player.eye.x,dz=z-player.eye.z,left=Math.hypot(dx,dz)
      if(left<near)return true
      player.yaw=Math.atan2(-dx,-dz)
      player.orient()
      this.keys[left<1.2?'delete':'add']('ShiftLeft')
      if(!this.sprint)this.keys.delete('ShiftLeft')
      this.player.move(stepSize,this.input,this.arena)
      this.arena.indoors.step(stepSize)
      this.arena.physics.sync()
    }
    return false
  }
}

// Doors to pass from the street to the landing of the stairs, room by room.
export function route(b,f=0){
  const plan=floorPlan(b),rooms=plan.rooms(f),inside=(r,p)=>p.x>=r.x0-.2&&p.x<=r.x1+.2&&p.z>=r.z0-.2&&p.z<=r.z1+.2
  const start=rooms.find(r=>r.doors.some(d=>d.street&&d.p.distanceTo(plan.door.p)<.6))
  const queue=[{room:start,way:[]}],seen=new Set([start])
  while(queue.length){
    const {room,way}=queue.shift()
    for(const door of room.doors)if(!door.street){
      const next=[...way,{p:door.p,dir:door.dir}]
      const {core}=plan,beyond=door.p.clone().addScaledVector(door.dir,.5)
      if(Math.abs(beyond.x-core.x)<core.w/2&&Math.abs(beyond.z-core.z)<core.d/2)return next
      const other=rooms.find(r=>r!==room&&!seen.has(r)&&inside(r,beyond))
      if(other){seen.add(other);queue.push({room:other,way:next})}
    }
  }
}
