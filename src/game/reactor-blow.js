import {clamp,toVec,vec} from './common.js'
import {strikeCraft} from './pilot.js'

// What the shock wave does to the player. It throws them a long way and takes their
// armor down to a tenth, but it never kills anybody who is as hard to kill as this.
// A tank keeps all of it out. Whatever they drive does not answer for two seconds.
const NEAR=250,FAR=720          // metres: the full force, and the last of it
const TENTH=10                  // armor that is left
const NUMB=2                    // seconds
const HURTS=520                 // metres up to which it costs armor
const FLIGHT=1.6                // seconds that it carries somebody
const way=vec(),step=vec()

export class Blow{
  constructor(reactor){
    this.reactor=reactor
    this.drift=vec()
    this.left=0
    this.struck=false
    this.done=!reactor.player?.eye
  }
  step(dt,front){
    if(this.done)return
    const {reactor}=this,{player}=reactor
    if(!this.struck){
      const d=reactor.distance(player.eye)
      if(front<d&&front<FAR)return
      this.struck=true
      if(d<FAR)this.strike(d)
      else this.done=true
      return
    }
    this.carry(dt)
  }
  strike(d){
    const {reactor}=this,{arena,player,p}=reactor,{response}=arena,{eye,craft}=player
    const force=clamp(1-(d-NEAR)/(FAR-NEAR),0,1)
    way.set(eye.x-p.x,0,eye.z-p.z)
    if(way.lengthSq()<1)way.set(1,0,0)
    way.normalize()
    arena.emit('reactorFront',eye.clone(),force,way.clone())
    if(craft)this.jolt(craft,force)
    else if(!arena.indoors?.ride?.holding){
      const lee=arena.inside?.6:1
      this.drift.copy(way).multiplyScalar((5+25*force)*lee).setY((2.5+9*force)*lee)
      this.left=FLIGHT
      arena.emit('thrown',eye.clone(),force)
    }
    if(!response)return
    response.bearing=Math.atan2(way.x,-way.z)
    response.hit=.54
    arena.emit('armor',eye.clone(),1+force)
    if(craft||arena.rules?.invulnerable||player.arrival>0||d>HURTS)return
    response.lastHurt=arena.time
    const least=Math.max(TENTH,response.hp-(d<NEAR?Infinity:90*force/(arena.perks?.armor??1)))
    response.hp=Math.min(response.hp,least)
  }
  // The controls are dead for a moment, and the hull goes along with the wave.
  jolt(craft,force){
    const {arena,player,p}=this.reactor,{obj}=craft,tank=obj?.kind==='tank'
    craft.numb=arena.time+NUMB
    const body=obj?.body
    if(body?.isDynamic?.()){
      const v=toVec(body.linvel()),speed=tank?3.5*force:6+20*force
      v.addScaledVector(way,speed).y+=tank?.6*force:1.5+5*force
      body.setLinvel(v,true)
      if(!tank)body.setAngvel(toVec(body.angvel()).add(vec(way.z,0,-way.x).multiplyScalar(1.6*force)),true)
    }else craft.v?.addScaledVector?.(way,16*force)
    if(!tank)strikeCraft(arena,player,Math.min(craft.hp*.9,(craft.maxHp??craft.hp)*.8*force),p.clone(),way.clone())
    this.left=NUMB
  }
  carry(dt){
    const {arena,player}=this.reactor,{drift}=this
    this.left-=dt
    if(this.left<=0||player.craft){
      if(this.left<=0)this.done=true
      return
    }
    arena.physics.move(player.eye,step.copy(drift).multiplyScalar(dt))
    drift.multiplyScalar(Math.exp(-dt*(player.grounded&&this.left<FLIGHT-.3?4:.9)))
    drift.y-=9*dt
    if(drift.y>0){
      player.velocity.y=Math.max(player.velocity.y,-1)
      player.grounded=false
    }else drift.y=0
  }
  dispose(){this.reactor=null;this.done=true}
}
