import {H,TAU,clamp,seeded,vec} from './common.js'
import {onLand} from './world.js'
import {strikeRoof} from './weather-damage.js'

// Lightning. One flash at a time, never two within GAP seconds and never a
// flicker: the many strokes of a real flash are one soft pulse here, so that
// nobody is dazzled. The channel ends at the highest thing near the place that
// the storm has chosen. The thunder comes as late as its way is long.
export const GAP=2.5
const SOUND=343               // metres per second
const RISE=.05                // seconds to full light: three pictures
const OVER=2.2                // seconds until the last glow is gone
const CLEAR=28                // metres between the player and any channel
const NEAR=75                 // how far around the chosen place something high counts
const CLOUD=[250,330]         // height of the base of the clouds
const ECHOES=4

const {hypot,max,min,sin,cos,exp}=Math
const at=vec(),line=vec(),off=vec()

// The light of one flash over its age: up within three pictures, down fast,
// with a glow in the clouds that stays a little longer.
export function lightAt(age){
  if(age>=OVER)return 0
  if(age<RISE){const t=age/RISE;return t*t*(3-2*t)}
  const t=age-RISE
  return .78*exp(-t/.13)+.22*exp(-t/.42)*(1-t/(OVER-RISE))
}

export class Strikes{
  constructor(arena,player){
    this.arena=arena
    this.player=player
    this.rng=seeded(4177)
    this.wait=5
    this.since=Infinity       // seconds from the last flash
    this.age=Infinity         // the same while something of it can be seen
    // What the renderer draws: the channel from the cloud to the place that was
    // hit. `struck` is false for a flash inside the clouds, which has no foot.
    this.bolt={from:vec(),to:vec(),power:0,seed:0,age:Infinity,struck:false,count:0}
    // Thunder on its way. The places are used again.
    this.echoes=Array.from({length:ECHOES},()=>({p:vec(),left:Infinity,size:0}))
  }
  step(dt,weather){
    this.wait-=dt
    this.since+=dt
    if(this.wait<=0){
      // The first flash waits until the clouds of the storm have come.
      this.wait=weather.storm<.8?4:this.next()
      if(weather.storm>=.8)this.discharge()
    }
    this.sound(dt)
    if(this.age===Infinity)return 0
    this.age+=dt
    if(this.age>=OVER)this.age=Infinity
    this.bolt.age=this.age
    return this.bolt.power*lightAt(this.age)
  }
  // Seconds until the next flash. Now and then two come close together.
  next(){
    const {rng}=this
    return GAP+(rng()<.24?1.2*rng():3+11*rng())
  }
  sound(dt){
    for(const e of this.echoes){
      if(e.left===Infinity||(e.left-=dt)>0)continue
      e.left=Infinity
      this.arena.emit('thunder',e.p.clone(),e.size)
    }
  }
  // Lightning at the highest thing near a place that somebody has chosen, or
  // nothing while the last flash is too fresh.
  at(x,z){
    if(this.since<GAP)return false
    const target=highest(this.arena,x,z,()=>1)
    if(!target)return false
    this.wait=Math.max(this.wait,GAP)
    this.discharge(target)
    return true
  }
  discharge(chosen=null){
    const {rng,arena}=this,within=!chosen&&rng()<.36,target=chosen??(within?null:this.target())
    const {bolt}=this
    if(target)this.channel(target.p)
    else this.sheet()
    const eye=this.eye(),far=hypot(bolt.to.x-eye.x,bolt.to.z-eye.z)
    bolt.struck=!!target
    bolt.seed=1+Math.floor(rng()*9973)
    bolt.count++
    bolt.power=target?clamp(1.12-far/900,.42,1):clamp(.6-far/3200,.24,.5)
    this.age=this.since=bolt.age=0
    this.echo(at.lerpVectors(bolt.to,bolt.from,target?.2:.5),far,target?1:.6)
    if(!target)return
    arena.emit('lightning',bolt.to.clone(),bolt.power,null,bolt)
    strikeRoof(arena,target,rng,weatherRain(arena))
  }
  echo(p,far,loud){
    const e=this.echoes.find(e=>e.left===Infinity)
    if(!e)return
    e.p.copy(p)
    e.left=max(.12,far/SOUND)
    e.size=loud*clamp(1.15-far/1100,.25,1)
  }
  eye(){return this.player?.craft?.obj?.p??this.player?.eye??this.arena.viewer??at.set(0,2,0)}

  // --- where ----------------------------------------------------------------------
  // Mostly in front of the player, between a hundred and six hundred metres away.
  // Then the highest thing around that place, unless the player is beside it.
  target(){
    const {rng}=this,eye=this.eye(),rod=this.arena.meridian?.rod(eye,rng)
    if(rod&&this.clear(rod.p,eye))return rod
    for(let i=0;i<4;i++){
      const ahead=rng()<.7,yaw=(this.player?.yaw??0)+(ahead?(rng()-.5)*1.5:rng()*TAU),r=100+500*rng()**1.7
      const x=eye.x-sin(yaw)*r,z=eye.z-cos(yaw)*r
      const found=highest(this.arena,x,z,rng)
      if(found&&this.clear(found.p,eye))return found
    }
    return null
  }
  // The channel leans towards the place from a point in the clouds beside it.
  channel(p){
    const {bolt,rng}=this,eye=this.eye(),a=rng()*TAU,r=20+70*rng()
    bolt.to.copy(p)
    bolt.from.set(p.x+cos(a)*r,CLOUD[0]+(CLOUD[1]-CLOUD[0])*rng(),p.z+sin(a)*r)
    // Whoever flies there sees it come down on the other side of the house.
    if(!this.passes(eye))bolt.from.set(2*p.x-bolt.from.x,bolt.from.y,2*p.z-bolt.from.z)
  }
  sheet(){
    const {bolt,rng}=this,eye=this.eye(),yaw=(this.player?.yaw??0)+(rng()-.5)*2.6,r=700+900*rng()
    bolt.to.set(eye.x-sin(yaw)*r,CLOUD[1]-20*rng(),eye.z-cos(yaw)*r)
    const a=rng()*TAU
    bolt.from.set(bolt.to.x+cos(a)*320,CLOUD[1]+30,bolt.to.z+sin(a)*320)
  }
  clear(p,eye){
    return hypot(p.x-eye.x,p.z-eye.z)>CLEAR&&(!this.player||hypot(p.x-this.player.eye.x,p.z-this.player.eye.z)>CLEAR)
  }
  passes(eye){
    const {from,to}=this.bolt
    line.subVectors(from,to)
    const t=clamp(off.subVectors(eye,to).dot(line)/line.lengthSq(),0,1)
    return off.copy(to).addScaledVector(line,t).distanceTo(eye)>CLEAR
  }
}
const weatherRain=arena=>arena.weather?.rain??1

// Height counts, distance counts against it: that is how lightning finds masts.
const rank=(top,x,z,p)=>top-.55*hypot(p.x-x,p.z-z)

export function highest(arena,x,z,rng){
  let best=null,most=-Infinity
  for(const b of arena.city.towers){
    if(!b.rows.length||Math.abs(b.x-x)>NEAR||Math.abs(b.z-z)>NEAR)continue
    const v=rank(b.top,x,z,b)
    if(v>most){most=v;best={tower:b}}
  }
  for(const s of arena.structures?.list??[]){
    // Its height counts from its own ground, which may lie on a mountain.
    const p=s.p??s,top=s.top??(p.y??0)+(s.height??0)
    if(!(top>12)||Math.abs(p.x-x)>NEAR||Math.abs(p.z-z)>NEAR)continue
    const v=rank(top,x,z,p)
    if(v>most){most=v;best={structure:s,p:vec(p.x,top,p.z)}}
  }
  // Aircraft are hit now and then, never the one that the player flies.
  if(rng()<.2)for(const u of arena.response?.units??[])
    if(u.kind==='helicopter'&&u.hp>0&&hypot(u.p.x-x,u.p.z-z)<NEAR*2)best={helicopter:u,p:vec(u.p.x,u.p.y+1.6,u.p.z)}
  if(best?.tower)best.p=tip(best.tower)
  if(best)return best
  return onLand(x,z)?null:{water:true,p:vec(x,-3.6,z)}
}
// The top of the highest thing on a roof: a mast, a tank, the lift house.
export function tip(b){
  const p=vec(b.x,b.base+b.rows.length*H,b.z)
  for(const a of b.crown??[]){
    const upright=Math.abs(1-2*(a.q.x*a.q.x+a.q.z*a.q.z)),top=a.p.y+upright*a.s.y*.5
    if(top>p.y&&upright>.9)p.set(a.p.x,top,a.p.z)
  }
  return p
}
