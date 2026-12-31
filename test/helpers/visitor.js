import {Physics,stepSize} from '../../src/game/physics.js'
import {Arena} from '../../src/game/arena.js'
import {Player} from '../../src/game/player.js'
import {floorPlan} from '../../src/game/floor-plan.js'
import {H,vec} from '../../src/game/common.js'

await Physics.ready()
export {stepSize}
export const FEET=1.64

// A player who holds keys and walks from point to point, in a city of its own.
// Only his body, the buildings that open for him and the colliders are moved,
// unless a test asks for whole steps of the city.
export class Visitor{
  constructor(arena,at){
    this.arena=arena
    this.player=new Player()
    this.player.eye=at.clone()
    this.player.flying=false
    this.sprint=false
    this.awake=false          // whether the whole city moves with every step
    this.keys=new Set()
    this.input={stickX:0,stickY:0,held:k=>this.keys.has(k)}
    arena.trafficGrid.player=this.player
  }
  get eye(){return this.player.eye}
  get feet(){return this.player.eye.y-FEET}
  tick(){
    const {arena}=this
    if(this.awake)return this.live(1)
    this.player.move(stepSize,this.input,arena)
    arena.indoors.step(stepSize)
    arena.rebuild()
    // A whole step of the solver as in the game. After a few steps of no
    // length its search tree can lose a floor until the next one.
    arena.physics.step()
  }
  // Steps of the whole city, with everything that falls and rolls in it.
  live(steps,each=null,weapon=null){
    const {player,arena}=this
    for(let i=0;i<steps;i++){
      player.move(stepSize,this.input,arena)
      arena.step(stepSize,{origin:player.eye,dir:player.dir,weapon:weapon??0,fire:weapon!==null})
      if(each?.(i)===false)return
    }
  }
  stand(steps){
    this.keys.clear()
    for(let i=0;i<steps;i++)this.tick()
  }
  look(x,z,y=this.eye.y){
    const dx=x-this.eye.x,dz=z-this.eye.z
    this.player.yaw=Math.atan2(-dx,-dz)
    this.player.pitch=Math.atan2(y-this.eye.y,Math.hypot(dx,dz))
    this.player.orient()
  }
  // Walks straight to a point of the floor plan. False when he gets stuck.
  to(x,z,near=.3,limit=900,each=null){
    let best=Infinity,since=0
    for(let i=0;i<limit;i++){
      const left=Math.hypot(x-this.eye.x,z-this.eye.z)
      if(left<near){this.keys.clear();return true}
      if(left<best-.02){best=left;since=i}
      else if(i-since>150)break
      this.look(x,z)
      this.keys.add('KeyW')
      if(this.sprint&&left>1.2)this.keys.add('ShiftLeft')
      else this.keys.delete('ShiftLeft')
      this.tick()
      each?.()
    }
    this.keys.clear()
    return false
  }
}

// Where to walk through a door. A column may stand in the middle of a wide
// opening.
export function gap({pillars},{p,dir}){
  if(!pillars.some(a=>Math.hypot(a.x-p.x,a.z-p.z)<1))return p
  return p.clone().addScaledVector(vec(dir.z,0,dir.x),1.4)
}
// Doors to pass from the street to the landing of the stairs, room by room.
export function route(b,f=0){
  const plan=floorPlan(b),rooms=plan.rooms(f),{core}=plan
  const inside=(r,p)=>p.x>=r.x0-.2&&p.x<=r.x1+.2&&p.z>=r.z0-.2&&p.z<=r.z1+.2
  const start=rooms.find(r=>r.doors.some(d=>d.street&&d.p.distanceTo(plan.door.p)<.6))
  const queue=[{room:start,way:[]}],seen=new Set([start])
  while(queue.length){
    const {room,way}=queue.shift()
    for(const door of room.doors)if(!door.street){
      const next=[...way,{p:gap(plan,door),dir:door.dir}],beyond=door.p.clone().addScaledVector(door.dir,.5)
      if(Math.abs(beyond.x-core.x)<core.w/2&&Math.abs(beyond.z-core.z)<core.d/2)return next
      const other=rooms.find(r=>r!==room&&!seen.has(r)&&inside(r,beyond))
      if(other){seen.add(other);queue.push({room:other,way:next})}
    }
  }
}

// In the street, five metres in front of the main door, or a little aside or
// nearer where a tree or rubbish stands in the way.
export function caller(index,{sprint=false}={}){
  const arena=new Arena('free'),b=arena.city.towers[index],plan=floorPlan(b),{door}=plan
  const spots=[[5,0],[5,1.6],[5,-1.6],[5,3],[5,-3],[2.1,0],[2.1,1.4],[2.1,-1.4]]
    .map(([out,k])=>door.p.clone().addScaledVector(door.dir,out).add(vec(door.dir.z*k,0,door.dir.x*k)).setY(b.base+FEET+.03))
  const open=p=>arena.physics.walker.free(p.clone().setY(p.y-.74))&&[-1.2,-.4].every(y=>{
    const from=p.clone().setY(p.y+y),way=door.p.clone().setY(from.y).sub(from)
    return [-.45,-.3,-.15,0,.15,.3,.45].every(k=>!arena.physics.ray(from.clone().add(vec(way.z*k/way.length(),0,-way.x*k/way.length())),way.clone().normalize(),way.length()-1.2,null,true))
  })
  const start=spots.find(open)??spots[0],him=new Visitor(arena,start)
  him.sprint=sprint
  him.stand(40)
  return {arena,b,plan,him,start}
}
// In the middle of a room with windows on this floor, or in one of this use.
export function guest(index,f,fits=r=>r.use!=='corridor'&&r.use!=='bath'&&r.windows.length>0){
  const arena=new Arena('free'),b=arena.city.towers[index],plan=floorPlan(b)
  const room=plan.rooms(f).filter(fits).sort((a,c)=>(c.x1-c.x0)*(c.z1-c.z0)-(a.x1-a.x0)*(a.z1-a.z0))[0]
  const him=new Visitor(arena,vec((room.x0+room.x1)/2,b.base+f*H+FEET+.1,(room.z0+room.z1)/2))
  him.stand(60)
  return {arena,b,plan,him,room}
}
