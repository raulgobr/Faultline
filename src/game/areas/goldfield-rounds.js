import {vec,quat,clamp,TAU,UP,part,seeded,ID,MAT as M} from '../common.js'
import {buildUnit,updateUnit} from '../fleet.js'
import {HEALTH,NAMES} from '../garage.js'
import {heightAt,normalAt} from '../terrain.js'

// The machines at work in the fields around Goldfield: a harvester in the wheat, a tractor
// that sprays the stubble. They follow a round that nobody sees until somebody takes one
// or something hits it. From then on it is a vehicle like any other, and the farmer runs.
// While the player is far away they stand still and cost a few comparisons.
const STEP=1                          // metres from point to point of a round
const PACE=3.7,BEND=2.7,ACCEL=.8      // metres per second in a lane and in a turn, and m/s2
const AWAKE=430,LOOK=.25              // metres to the player, seconds between two looks ahead
const LOOP=8                          // radius of the loop that ends a round
const SCARED=.8,HEARS=15              // share of its strength below which the farmer leaves, and metres to a bang
export const ROUNDS=[
  {kind:'combine',x:614,z:-694,long:76,r:18,lane:6},
  {kind:'tractor',x:1000,z:-1068,long:66,r:15,lane:5,tool:true}
]
// Lanes up and down around a middle that moves on by one lane with each turn, across once
// more, and in a loop back to where it began: [{x,z,yaw,bend}], yaw 0 looks to -z.
export function course({x,z,long,r,lane}){
  const list=[]
  let yaw=0
  const go=(metres,bend=0)=>{
    const n=Math.round(metres/STEP)
    for(let i=0;i<n;i++){
      yaw+=bend/n/2
      x-=Math.sin(yaw)*metres/n
      z-=Math.cos(yaw)*metres/n
      yaw+=bend/n/2
      list.push({x,z,yaw,bend:bend!==0})
    }
  }
  for(let i=Math.round(2*r/lane);i--;){
    go(long);go(Math.PI*r,-Math.PI)
    go(long);go(Math.PI*(r-lane/2),-Math.PI)
  }
  go(long);go(Math.PI*r,Math.PI);go(long)
  go(LOOP*TAU/4,-TAU/4);go(LOOP*TAU*.75,TAU*.75);go(LOOP*2)
  return list
}
// The sprayer hangs on the arms behind the tractor, and is a part of it.
function mount(u){
  const a=part(0,1.5-u.s.y*.5,4,2.8,2.7,3.6,0xb5402e,M.METAL,ID,'farmSprayer')
  u.full?.push(a)
  u.distant?.push(a)
  u.hulls.push({p:vec(0,1.6-u.s.y*.5,4),q:ID,s:vec(2.3,1.7,2.9),weight:10})
  u.sprays=true
}
const up=vec(),spin=quat(),way=vec(),ray=vec(),down=vec(0,-1)

export class Rounds{
  constructor(arena,player){
    this.arena=arena
    this.player=player
    this.list=ROUNDS.map((r,i)=>this.build(r,i))
  }
  build(r,i){
    const {arena}=this,u=buildUnit(r.kind),hp=HEALTH[r.kind],road=course(r)
    if(r.tool)mount(u)
    Object.assign(u,{military:true,offDuty:true,dislodged:true,stopped:true,hp,maxHp:hp,p:vec(),q:quat(),v:vec(),speed:0,age:0,
      fired:0,settle:0,settleAt:0,route:null,crew:null})
    const t={u,road,id:70900+i,at:i*40,speed:0,look:0,blocked:false,free:false}
    u.atWork=true                     // somebody sits in it, see cabin-parts.js
    this.pose(t)
    arena.objects.push(u)
    arena.physics.attach(u,true)
    updateUnit(u,0,arena.time,down)
    ;(arena.garage??=[]).push({kind:r.kind,name:NAMES[r.kind],p:u.p,obj:u,taken:false})
    return t
  }
  pose({u,road,at}){
    const i=Math.floor(at),a=road[i],b=road[(i+1)%road.length],k=at-i
    let turn=b.yaw-a.yaw
    turn-=Math.round(turn/TAU)*TAU
    const x=a.x+(b.x-a.x)*k,z=a.z+(b.z-a.z)*k
    normalAt(x,z,up)
    u.p.set(x,heightAt(x,z),z).addScaledVector(up,u.s.y*.5)
    u.q.setFromUnitVectors(UP,up).multiply(spin.setFromAxisAngle(UP,a.yaw+turn*k))
  }
  step(dt){
    const eye=this.player?.eye
    for(let i=0;i<this.list.length;i++){
      const t=this.list[i],{u}=t
      if(t.free)continue
      if(this.lost(t))this.release(t)
      else if(!eye||Math.abs(eye.x-u.p.x)<AWAKE&&Math.abs(eye.z-u.p.z)<AWAKE)this.drive(t,dt)
      else u.speed=t.speed=0
    }
  }
  // Something goes off: whoever is close enough leaves the machine and runs.
  alarm(p,size){
    for(const t of this.list)if(t.u.p.distanceToSquared(p)<(HEARS+size*4)**2)t.scared=true
  }
  // Taken by the player, shot at, thrown over, or held by the hand of a giant.
  lost({u,scared}){return scared||!u.body||u.hp<u.maxHp*SCARED||u.wrecked||u.submerged||u.body.isDynamic()||this.player?.craft?.obj===u||this.arena.held===u}
  release(t){
    const {u}=t,{arena}=this,{crowd}=arena
    t.free=true
    u.speed=0
    u.atWork=false
    if(!u.body)return
    if(this.player?.craft?.obj!==u)arena.activate(u)
    if(!crowd?.add||!(u.hp>0)||crowd.people.length>=crowd.maxPeople)return
    const spot=vec(-u.s.x*.5-.9,0,.4).applyQuaternion(u.q).add(u.p)
    spot.y=arena.streetHeight(spot)
    // The same person who sat there, as in drivers.js.
    const rider=u.inside?.at(-1),a=crowd.add(spot,'civilian',null,seeded(t.id))
    if(!a)return
    if(a.style&&rider)Object.assign(a.style,{coat:rider.color,skin:-1-rider.param})
    a.transient=crowd.time+60
    crowd.alarm?.(a,u.p)
  }
  drive(t,dt){
    const {road,u}=t,here=road[Math.floor(t.at)]
    if((t.look-=dt)<=0){
      const {wildfire}=this.arena
      t.look=LOOK
      t.blocked=this.inWay(u)
      if(wildfire?.burning>0&&wildfire.hot?.(u.p.x,u.p.z))t.scared=true
    }
    t.speed+=clamp((t.blocked?0:here.bend?BEND:PACE)-t.speed,-3*dt,ACCEL*dt)
    u.speed=t.speed
    if(t.speed<.01)return
    t.at=(t.at+t.speed*dt/STEP)%road.length
    this.pose(t)
    u.body.setNextKinematicTranslation(u.p)
    u.body.setNextKinematicRotation(u.q)
    updateUnit(u,dt,this.arena.time,down)
  }
  // It waits for the player, for what lies in its lane, and for a hole in the field.
  inWay(u){
    way.set(0,0,-1).applyQuaternion(u.q)
    const {arena,player}=this,half=u.s.z*.5,eye=player?.eye
    if(eye){
      const x=eye.x-u.p.x,z=eye.z-u.p.z,along=x*way.x+z*way.z
      if(along>0&&along<half+9&&Math.abs(x*way.z-z*way.x)<4&&eye.y<u.p.y+4)return true
    }
    ray.copy(u.p).addScaledVector(way,half+5)
    if((arena.craters?.heightAt(ray.x,ray.z)??0)<-.35)return true
    ray.copy(u.p).addScaledVector(way,half+.4)
    const hit=arena.physics.ray(ray,way,5,u,true)
    return !!hit&&hit.obj?.kind!=='ground'&&(hit.obj?.s?.y??9)>.7
  }
}
