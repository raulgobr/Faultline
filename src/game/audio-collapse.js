import {limit,random,place,carry,SOUND} from './audio-space.js'
import {rumble} from './audio-sources.js'

// The long sound of a building coming down. Nothing here is a recording of a
// collapse. Four layers follow the simulation, so a tower that hangs, tips,
// pancakes or slides sounds different every time:
//   groan  while a structure carries more than it can, before it lets go
//   roar   from the energy of everything that is falling
//   crush  from the energy of contacts, including those too many to separate
//   grit   dust and small pieces that keep running after the last contact
const ROAR=110000,CRUSH=9000
const GAP=1                   // seconds without a step after which its past is forgotten
const SILENCE={top:{level:0},ground:{level:0}}
const ease=(from,to,dt,time)=>to+(from-to)*Math.exp(-dt/time)

export class Collapse{
  constructor(){this.reset()}
  reset(){
    Object.assign(this,{impulse:0,contact:0,dusty:0,settle:0,fall:0,reach:0,time:null,nextGroan:0,at:null,spots:null})
  }
  // One contact, with its kinetic energy in kilojoules.
  hit(p,energy,distance){
    if(!(energy>0))return
    const heard=energy*carry(distance)**2
    this.impulse+=heard
    this.follow(p,heard/(heard+this.contact*.5+1))
  }
  dust(p,size,distance){
    this.dusty+=.012*Math.min(size,16)*carry(distance)
    this.follow(p,.06)
  }
  // The debris field moves smoothly between contacts. A body that the solver
  // has lost has no valid position and is left out.
  follow(p,share){
    if(!Number.isFinite(p.x+p.y+p.z))return
    this.at??={x:p.x,y:p.y,z:p.z}
    for(const axis of ['x','y','z'])this.at[axis]+=(p[axis]-this.at[axis])*share
  }
  // Advance to time t and return the level and place of each layer.
  step(ear,arena,t){
    const dt=limit(t-(this.time??t),0,.25)
    // Behind the map the city goes on without the mixer. What came down there is
    // over, and would crash all at once.
    if(!(t-this.time<GAP))this.impulse=this.dusty=0
    this.time=t
    const moving=rumble(ear,arena)
    const decay=Math.exp(-dt/.32)
    this.contact=this.contact*decay+this.impulse
    this.impulse=0
    const crush=limit((this.contact/CRUSH)**.55,0,1.1),force=limit((moving.power/ROAR)**.8,0,1.15)
    // Air and dust take a moment to join a falling mass. The roar swells until
    // the crash and then stops short.
    this.fall=ease(this.fall,force,dt,force>this.fall?1.1:.16)
    if(this.fall<.002)this.fall=0
    this.reach=moving.reach||this.reach
    const roar=this.fall*this.reach
    // Dust rises fast and settles slowly.
    const cloud=limit(Math.max(crush*.85,roar*.45,this.dusty),0,1)
    this.dusty*=Math.exp(-dt/.9)
    this.settle=ease(this.settle,cloud,dt,cloud>this.settle?.22:2.3)
    // A small piece may be gone before it is loud. Its roar still dies away
    // somewhere, so the first piece gives the place.
    if(moving.focus&&(roar>.02||!this.at))this.follow(moving.focus,limit(dt*2.5,0,1))
    if(this.contact<1)this.contact=0
    if(this.settle<.002)this.settle=0
    return {roar,crush,grit:this.settle,at:this.at,falling:moving.focus,strain:this.strain(arena,ear,t)}
  }
  // Steel complains while a mass pivots on its last columns, hangs from them
  // or rests on floors that yield. A piece in free fall falls silent.
  strain(arena,ear,t){
    if(t<this.nextGroan)return null
    let best=null,most=0
    for(const o of arena?.falling||[]){
      if(!o.p||o.free||!(o.foot||o.hanging||o.sliding||o.loaded))continue
      const speed=Math.hypot(o.velocity?.x||0,o.velocity?.y||0,o.velocity?.z||0)
      const load=Math.cbrt(o.materialMass||o.liveVolume||60)*limit(speed/1.5,.15,1)*
        carry(Math.hypot(o.p.x-ear.eye.x,o.p.y-ear.eye.y,o.p.z-ear.eye.z))
      if(load>most){most=load;best=o}
    }
    if(!best||most<1)return null
    this.nextGroan=t+random(.42,1.15)
    return {p:best.p,size:limit(Math.cbrt(best.materialMass||best.liveVolume||60)*.6,2,9)}
  }
  // Hand the layers to the loops. Every change is scheduled for the moment it
  // reaches the listener. Returns how loud the whole bed is.
  play(ear,loops,layers,rate){
    const {roar,crush,grit,at,falling}=layers,field=at||falling
    if(!field||roar+crush+grit<.001)this.spots=null
    else if(!(this.time<this.spots?.until)){
      const from=p=>{
        const spot=place(ear,p,ear.towers,{exposed:true,radius:9})
        // A field of debris is wide. It never sits in one ear.
        return {level:1,pan:spot.pan*.72,distance:spot.distance,cut:Math.max(spot.cut,300)}
      }
      const ground=from(field)
      this.spots={until:this.time+.13,ground,top:falling?from(falling):ground}
    }
    const {top,ground}=this.spots||SILENCE
    const late=spot=>Math.min(3,(spot.distance||0)/SOUND/rate)
    loops.set('roar',{texture:'roar',hz:150,q:.1,level:.58*roar,smooth:.13,pitch:.8+.3*roar,from:top,delay:late(top),solid:true,send:.12})
    loops.set('crush',{texture:'crush',hz:420,q:.1,level:.66*crush,smooth:.055,pitch:1.08-.2*crush,from:ground,delay:late(ground),solid:true,send:.2})
    loops.set('grit',{texture:'grit',hz:3300,q:.35,level:.42*grit,smooth:.16,from:ground,delay:late(ground),solid:true})
    return Math.max(.8*roar,crush)
  }
}
