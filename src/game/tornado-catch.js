import {clamp,vec} from './common.js'
import {massOf} from './physics.js'
import {axisAt,radiusAt} from './tornado-wind.js'
import {letGo} from './steelwork-fall.js'

// What the funnel has picked up. Up to MOST bodies are led around it by the
// hand: each has a ring it keeps to, climbs while it is held, and is thrown out
// when its time is up. The solver still sees every one of them, so they hit
// walls and each other, and once thrown out they are ordinary flying cars.
export const MOST=60
const CARS=22                      // of them on wheels
const HEAVIEST=5.4                 // tonnes
const LOOK=1/14                    // share of all objects that is looked at per step
const FREED=7                      // seconds before the same thing is caught again
const WALL=14                      // metres a second up a wall that is in the way
const LOST=1.7                     // seconds against it until the wind turns there
const axis=vec(),now=vec(),spin=vec()
const fixed=new Set(['ruin','bridge','boat','ship','freighter','train','wagon','structure','ground','tower','hydrant'])

export class Catch{
  constructor(arena,funnel){
    this.arena=arena
    this.funnel=funnel
    this.slots=Array.from({length:MOST},()=>({obj:null,age:0,hold:0,ring:1,wide:1,swift:0,lift:0,grip:0,roof:0,stuck:0,car:false}))
    this.held=new Set()
    this.freed=new Map()
    this.at=0
    this.count=this.cars=0
    this.thrown=0
  }
  step(dt){
    this.look()
    this.count=this.cars=0
    for(let i=0;i<MOST;i++){
      const slot=this.slots[i]
      if(!slot.obj)continue
      this.count++
      if(slot.car)this.cars++
      this.carry(slot,dt)
    }
  }
  // A slice of everything that lies about. At most two new ones per step: to
  // wake a car costs as much as to carry a dozen.
  look(){
    const {arena,funnel,freed}=this,{objects,time}=arena
    if(this.count>=MOST||funnel.power<.3)return
    let taken=0
    const n=Math.ceil(objects.length*LOOK)
    for(let k=0;k<n&&taken<2;k++){
      this.at=(this.at+1)%Math.max(1,objects.length)
      const o=objects[this.at],dx=o.p.x-funnel.p.x,dz=o.p.z-funnel.p.z,reach=funnel.r+15
      if(dx>reach||dx<-reach||dz>reach||dz<-reach||this.held.has(o))continue
      if(!this.wants(o,Math.sqrt(dx*dx+dz*dz)))continue
      const until=freed.get(o)
      if(until>time)continue
      if(until)freed.delete(o)
      if(this.indoors(o))continue
      if(this.take(o))taken++
    }
    if(freed.size>140)freed.clear()
  }
  wants(o,d){
    const {arena,funnel}=this
    // Of a crane or a house it takes the pieces that have come off.
    if(fixed.has(o.kind)&&!(o.kind==='structure'&&o.rubble)||o===arena.held||o.tyres||o.submerged||o.p.y-funnel.p.y>90)return false
    if(o.military&&(o.hp>0||!o.active))return false
    const mass=massOf(o)
    if(mass>HEAVIEST||!(o.body||o.collider||o.colliders))return false
    if(o.vehicle&&this.cars>=CARS)return false
    return d<funnel.r*1.05+(mass<.4?13:mass<1.3?8:4.5)*funnel.power
  }
  // Desks and chairs behind a torn front stay where they are.
  indoors({p}){
    for(const b of this.funnel.near)if(p.y<b.top&&Math.abs(p.x-b.x)<b.w*.5&&Math.abs(p.z-b.z)<b.d*.5)return true
    return false
  }
  take(o){
    const slot=this.slots.find(s=>!s.obj),{arena}=this
    if(!slot)return false
    if(!o.active)arena.activate(o)
    if(!o.body||!o.active)return false
    if(o.hinge)letGo(o)
    const mass=massOf(o),light=clamp(1-mass/2.6,0,1)
    slot.obj=o
    slot.age=slot.stuck=0
    slot.car=!!o.vehicle
    slot.hold=arena.range(2.6,5.2)+4*light
    slot.ring=arena.range(.6,.9)
    slot.wide=arena.range(1,1.4)+.25*light
    slot.swift=arena.range(21,27)+6*light
    slot.lift=arena.range(4.6,6.6)+5*light
    slot.grip=1.9+2.6*light
    slot.roof=arena.range(28,58)+46*light*arena.random()
    this.held.add(o)
    this.count++
    if(slot.car)this.cars++
    o.unpaid=!!arena.unpaid
    o.body.setAngvel(spin.set(arena.range(-2,2),arena.range(-3,3),arena.range(-2,2)).multiplyScalar(.6+light),true)
    return true
  }
  carry(slot,dt){
    const {arena,funnel}=this,{obj:o}=slot
    if(!o.body||!o.active||o===arena.held||o.submerged||!arena.active.has(o)){this.drop(slot);return}
    slot.age+=dt
    const y=o.p.y-funnel.p.y
    axisAt(funnel,y,axis)
    const dx=o.p.x-axis.x,dz=o.p.z-axis.z,d=Math.max(.5,Math.hypot(dx,dz)),ring=radiusAt(funnel,y)*slot.ring
    const {power}=funnel,swift=slot.swift*(.45+.55*power),x=dx/d,z=dz/d
    // What the storm has left behind only falls down. The rest is thrown.
    if(d>ring*2+10||power<.12){this.drop(slot);return}
    if(slot.age>slot.hold||y>slot.roof+8){this.release(slot,x,z,swift);return}
    // Counterclockwise from above, like every storm north of the equator.
    const pull=clamp((ring-d)*2.1,-15,12),grip=1-Math.exp(-slot.grip*dt)
    o.body.linvel(now)
    // Between houses most of them meet a wall. There the wind goes up the
    // front, and takes them over the roof or lets them drop.
    const round=(now.x-funnel.v.x)*z-(now.z-funnel.v.z)*x
    slot.stuck=slot.age>.7&&round<swift*.3?slot.stuck+dt:Math.max(0,slot.stuck-dt*2)
    // What stays pinned to a front is hurled back across the street.
    if(slot.stuck>LOST){this.release(slot,-x,-z,swift*.55);return}
    // It rises in widening circles, and in narrow ones where the street is.
    slot.ring=slot.stuck?Math.max(.42,slot.ring-dt*1.4):Math.min(slot.wide,slot.ring+dt*.15)
    const climb=Math.max(slot.lift,slot.stuck>.12?WALL:0)*power*clamp((slot.roof-y)/12,-.4,1)
    now.x+=(z*swift+x*pull+funnel.v.x-now.x)*grip
    now.y+=(climb-now.y)*Math.min(1,grip*1.5)
    now.z+=(-x*swift+z*pull+funnel.v.z-now.z)*grip
    o.body.setLinvel(now,true)
    // Knocks inside the funnel leave the buildings to the storm itself, and
    // a car is dented a few times, not sixty times a second.
    o.breakUntil=arena.time+.25
    if(slot.car)o.nextDent=Math.max(o.nextDent||0,arena.time+.5)
  }
  release(slot,x,z,swift){
    const {arena}=this,{obj:o}=slot,out=arena.range(5,11)
    now.set(z*swift*1.12+x*out,arena.range(2,6.5),-x*swift*1.12+z*out)
    o.body.setLinvel(now,true)
    o.breakUntil=0
    o.nextDent=0
    this.thrown++
    this.drop(slot)
  }
  drop(slot){
    this.held.delete(slot.obj)
    this.freed.set(slot.obj,this.arena.time+FREED)
    slot.obj=null
  }
  // Everything falls where it is.
  letGo(){
    for(const slot of this.slots)if(slot.obj)this.drop(slot)
    this.freed.clear()
    this.count=this.cars=0
  }
}
