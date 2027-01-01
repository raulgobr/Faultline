import {MAT,PITCH,clamp,quat,vec} from './common.js'
import {gravity} from './physics.js'
import {soak,windowOf} from './blaze-crews.js'

// Water that leaves the pipes: the columns over broken hydrants and the mains
// that fill a crater. All of it costs nothing while every pipe is whole.
export const JETS=12
const POOLS=24
const HEIGHT=10.8,LIFE=[72,118]
const RISE=.7,FADE=11             // seconds until the column stands, and to die down
const LOOK=.2                     // how often a jet looks for what it hits
// A jet carries up to this many tonnes. Anything heavier just gets wet.
const CARRIES=2.2,LIGHT=.6
const DOUSE=6.5
// A main bursts when the floor of a crater reaches it.
export const MAIN_DEPTH=-1.5
// The water stops just below the street.
const BRIM=-.24
const GUTTER=30,CREEP=1.5         // metres of wet gutter, and how fast it gets there
const DRIES=55
// Metres of water around its wheels that drown the engine of a car. Whatever weighs more
// than WADES tonnes stands high enough and drives on.
const DEEP=.5,WADES=4
const GLANCE=.25                  // seconds between two looks at the cars in the craters
const CURRENT=3                   // seconds that the lamps outlive the engine

const at=vec(),push=vec(),local=vec(),spin=quat()

// Is this point below the body? `local` holds it in the frame of the body then.
function under(o,p){
  spin.copy(o.q).invert()
  local.subVectors(p,o.p).applyQuaternion(spin)
  return Math.abs(local.x)<o.s.x*.5+.15&&Math.abs(local.z)<o.s.z*.5+.15
}
// How high the underside of the body hangs over that point.
function belly(o){
  local.y=-o.s.y*.5
  return local.applyQuaternion(o.q).y+o.p.y
}

export class Water{
  constructor(arena,net,random){
    Object.assign(this,{arena,net,random})
    // {p,age,life,height,top,force,hold,gutter:{x,z,dx,dz,long},look,...}
    this.jets=[]
    // {x,z,radius,floor,level,age,life,flow,p}: `flow` is 1 while the main runs.
    this.pools=[]
    // Streets that dry again after a jet: {p,gutter,wet} with wet from 1 to 0.
    this.damp=[]
    this.pressure=1
    this.glance=0
  }
  get busy(){return this.jets.length>0||this.pools.length>0||this.damp.length>0}

  // A hydrant is gone. Its stump gives a minute or two of water.
  burst(p,life=LIFE[0]+(LIFE[1]-LIFE[0])*this.random()){
    const {arena,jets}=this,ground=arena.streetHeight(p)
    if(jets.length>=JETS){
      const weak=jets.reduce((a,b)=>a.life-a.age<b.life-b.age?a:b)
      jets.splice(jets.indexOf(weak),1)
    }
    const jet={p:vec(p.x,ground+.12,p.z),age:0,life,height:0,top:0,force:.93+.17*this.random(),
      hold:null,look:0,gutter:this.gutter(p),wet:0,wave:this.random()*7}
    jets.push(jet)
    arena.emit('hydrantBurst',jet.p.clone(),1,null,jet)
    arena.crowd?.nearby(jet.p,15,a=>arena.crowd.alarm(a,jet.p))
    return jet
  }
  // The kerb next to a point, and which way the water runs along it: away from
  // the nearest crossing.
  gutter({x,z}){
    const dx=x/PITCH-Math.round(x/PITCH),dz=z/PITCH-Math.round(z/PITCH),alongZ=Math.abs(dx)<Math.abs(dz)
    const line=v=>Math.round(v/PITCH)*PITCH
    return alongZ?{x:line(x)+Math.sign(dx)*7.05,z,dx:0,dz:Math.sign(dz),long:0}:
      {x,z:line(z)+Math.sign(dz)*7.05,dx:Math.sign(dx),dz:0,long:0}
  }

  step(dt){
    const {jets}=this,want=1/Math.sqrt(1+.085*Math.max(0,jets.length-1))
    this.pressure+=(want-this.pressure)*Math.min(1,dt*1.5)
    let n=0
    for(let i=0;i<jets.length;i++)if(this.run(jets[i],dt))jets[n++]=jets[i]
    jets.length=n
    for(let i=0;i<this.pools.length;i++)this.well(this.pools[i],dt)
    if(this.pools.length&&(this.glance-=dt)<=0)this.drown()
    if(this.damp.length)this.dry(dt)
  }
  dry(dt){
    for(const a of this.damp)a.wet-=dt/DRIES
    while(this.damp.length&&this.damp[0].wet<=0)this.damp.shift()
  }
  run(jet,dt){
    if((jet.age+=dt)>=jet.life){
      this.damp.push(jet)
      if(this.damp.length>JETS)this.damp.shift()
      return false
    }
    jet.wet=Math.min(1,jet.age/5)
    const rise=Math.min(1,jet.age/RISE),fall=Math.min(1,(jet.life-jet.age)/FADE)
    jet.height=HEIGHT*jet.force*this.pressure*rise*(2-rise)*Math.sqrt(fall)*(1+.035*Math.sin(jet.age*5.3+jet.wave))
    jet.gutter.long=Math.min(GUTTER,jet.age*CREEP)
    if((jet.look-=dt)<=0){
      jet.look+=LOOK
      this.strike(jet)
    }
    if(jet.hold)this.lift(jet,dt)
    else jet.top=jet.p.y+jet.height
    return true
  }
  // What stands on the stump, what falls into the column and what burns near it.
  strike(jet){
    const {arena}=this,{p}=jet
    jet.hold=null
    for(const o of arena.active){
      if(!o.body||Math.abs(o.p.x-p.x)>4||Math.abs(o.p.z-p.z)>4||o.p.y>p.y+jet.height+1||o.p.y<p.y-1)continue
      if(o.vehicle){
        if(under(o,p)&&(!jet.hold||o.p.y<jet.hold.p.y))jet.hold=o
      }else if(o.mass<LIGHT)this.toss(jet,o)
    }
    douse(arena,p,DOUSE,.5,jet.height+2)
    arena.crowd?.nearby(p,1.7,a=>this.drench(jet,a))
  }
  // Up with the water and out to the side it lies on.
  toss(jet,o){
    push.set(o.p.x-jet.p.x,0,o.p.z-jet.p.z)
    const d=push.length()
    if(d>1.15)return
    if(d>.02)push.multiplyScalar(1.5/d)
    push.y=6.5*(1-(o.p.y-jet.p.y)/(jet.height+2))+2
    o.body.applyImpulse(push.multiplyScalar(o.mass*(1-d*.5)),true)
  }
  drench(jet,a){
    push.set(a.p.x-jet.p.x,0,a.p.z-jet.p.z)
    if(push.lengthSq()<.01)push.set(1,0,0)
    this.arena.crowd.trip(a,1.6)
    a.v.addScaledVector(push.normalize(),2.6)
    a.due=0
  }
  // The water carries a small car like a weak spring: a hand's breadth when it
  // stands right over the stump, one corner up to a metre.
  lift(jet,dt){
    const o=jet.hold,{body}=o
    if(!body||!o.active||!under(o,jet.p)){jet.hold=null;return}
    const gap=Math.max(0,belly(o)-jet.p.y),v=body.linvel(),w=body.angvel()
    const rx=jet.p.x-o.p.x,rz=jet.p.z-o.p.z,vy=v.y+w.z*rx-w.x*rz
    const share=clamp(1.3-gap*1.4-vy*.45,0,1.15)*Math.min(1,jet.height/7)*clamp(CARRIES/o.mass,0,1.15)**2
    jet.top=jet.p.y+Math.min(gap+.1,jet.height)
    at.set(jet.p.x,jet.p.y+gap,jet.p.z)
    body.applyImpulseAtPoint(push.set(0,o.mass*gravity*share*dt,0),at,true)
  }

  // --- mains ----------------------------------------------------------------

  // A crater of this radius was dug at p. Returns the pool when the main under
  // the street lies open, or the older pool that the new hole has joined.
  open(p,radius){
    const {arena,pools}=this,floorAt=(x,z)=>arena.craters.heightAt(x,z)??0
    const old=pools.find(a=>Math.hypot(a.x-p.x,a.z-p.z)<Math.max(a.radius,radius)*.7)
    const floor=Math.min(floorAt(p.x,p.z),old?.floor??0)
    if(old){
      old.radius=Math.max(old.radius,radius)
      old.floor=floor
      old.share=clamp((old.level-floor)/(BRIM-floor),0,1)**2
      return old
    }
    const pipe=this.net.near('water',p.x,p.z,radius*.62)
    if(!pipe||floorAt(pipe.x,pipe.z)>MAIN_DEPTH||arena.districts?.dry?.(pipe))return null
    if(pools.length>=POOLS)pools.shift()
    const pool={x:p.x,z:p.z,radius,floor,level:floor+.05,share:0,age:0,flow:1,p:vec(pipe.x,floorAt(pipe.x,pipe.z),pipe.z)}
    pools.push(pool)
    arena.emit('hydrantBurst',pool.p.clone(),2,null,pool)
    return pool
  }
  // No more water comes to these places: the columns die down and no crater fills further.
  shut(there){
    for(const jet of this.jets)if(there(jet.p))jet.life=Math.min(jet.life,jet.age+FADE)
    for(const pool of this.pools)if(there(pool))pool.shut=true
  }
  // The deeper it gets, the wider the bowl and the slower the water climbs.
  well(pool,dt){
    pool.age+=dt
    if(pool.shut||pool.share>=1){
      if(pool.flow>0)pool.flow=Math.max(0,pool.flow-dt*.12)
      return
    }
    pool.flow=1
    pool.share=Math.min(1,pool.share+dt/(14+pool.radius*2.4))
    pool.level=pool.floor+(BRIM-pool.floor)*Math.sqrt(pool.share)
    if((pool.age%.5)<dt)douse(this.arena,at.set(pool.x,pool.level,pool.z),pool.radius*.8,1.5,.9)
  }
  // Metres of water over the ground at a point.
  depthAt(x,z){
    for(const a of this.pools)if((x-a.x)**2+(z-a.z)**2<a.radius*a.radius){
      const ground=this.arena.craters.heightAt(x,z)
      if(ground!==null&&ground<a.level)return a.level-ground
    }
    return 0
  }
  // Does this car stand so deep in a crater that its engine takes in water?
  swamps(o){
    const {pools}=this
    if(!pools.length||!o.vehicle&&!o.military||!o.body||o.wrecked||o.mass>WADES)return false
    const {p,s}=o
    return pools.some(a=>(p.x-a.x)**2+(p.z-a.z)**2<a.radius*a.radius&&a.level-p.y+s.y*.5>DEEP)
  }
  // Cars on the road stop at a crater, so whatever lies in one has fallen or was pushed in
  // and is a loose body. It stalls for good, which is nobody's deed and pays nothing. The
  // driver gets out by himself, see drivers.js, and the player has a few seconds more, see
  // pilot-car.js.
  drown(){
    const {arena}=this
    this.glance=GLANCE
    for(const o of arena.active){
      if(!o.stalled){if(o!==arena.physics.driven&&this.swamps(o))o.stalled=arena.time}
      else if(!o.dark&&arena.time>o.stalled+CURRENT)goDark(o)
    }
  }
}
// The battery is flat: no lamp, no beacon and no sign is lit any more.
function goDark(o){
  o.dark=true
  for(const a of o.full??o.parts)if(a.mat===MAT.GLOW)Object.assign(a,{mat:MAT.PLAIN,color:0x20232b})
}

// Water takes the life out of the fires around it, as the hoses do.
export function douse(arena,p,reach,amount,high=Infinity){
  const fires=arena.fx?.fires
  if(fires)for(let i=0;i<fires.length;i++){
    const f=fires[i]
    if(f.p.y<p.y+high&&(f.p.x-p.x)**2+(f.p.z-p.z)**2<reach*reach)f.life-=amount
  }
  const houses=arena.blaze?.fires
  if(houses)for(let i=0;i<houses.length;i++)if(rain(arena.blaze,houses[i],p,reach,high))return
}
// It gets in through the windows as well, into one burning room at a time.
function rain(blaze,fire,p,reach,high){
  const {b}=fire
  if(Math.abs(b.x-p.x)>b.w*.5+reach||Math.abs(b.z-p.z)>b.d*.5+reach)return false
  for(let i=fire.count-1;i>=0;i--){
    const tile=fire.tile(fire.live[i])
    if(!tile)continue
    windowOf(b,tile,local)
    if(local.y>p.y+high||(local.x-p.x)**2+(local.z-p.z)**2>reach*reach)continue
    soak(blaze,fire,i)
    return true
  }
  return false
}
