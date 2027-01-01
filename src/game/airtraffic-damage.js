import {damp,distanceToBox,quat,toVec,vec} from './common.js'
import {WATER,inWorld,onLand} from './world.js'
import {blame} from './score.js'
import {TYPES} from './airliner-types.js'
import {AIR} from './airtraffic-motion.js'
import {alarmOf,clearAway,fall,headingOf,pointsOf,settle,slowed,smash,wingAt} from './airtraffic-wreck.js'
import {Escape} from './airtraffic-escape.js'

// What happens to an aeroplane that is hit. As long as it is whole it is guided along
// its way, with a kinematic body for shots and contacts while the player is near.
//   parked or slow   it becomes a structure on its wheels: legs give way, wings burn
//   rolling          a small hit makes it stop, and everybody leaves on the slides. A
//                    large one throws it off its wheels at the speed that it has
//   in the air       an engine burns and it loses height, or a wing comes off and it
//                    goes down in a spin
const NEAR=520,LOSE=600                 // metres to the player between which it has a body
const BOLT=9.65                         // metres of the blast that does 100
const SCRATCH=11                        // damage that a parked one shrugs off
const FAST=14                           // m/s from which it does not simply stand still
const DRAIN=3.2                         // of its strength a second, once it burns in the air
const ROLL=[.8,1.7],LIFT=.55            // rad/s in a spin, share of its weight that the rest still carries
const TORNADO=70
const EDGE=60                           // metres to the edge of the world, where bodies are removed
const near=vec(),turn=quat(),v=vec(),spin=vec(),ahead=vec(),way=vec(),at=vec()

export class Damage{
  constructor(traffic){
    Object.assign(this,{traffic,rakes:[],falls:[],wrecks:[],burning:[]})
    this.escape=new Escape(traffic)
  }
  get arena(){return this.traffic.arena}

  // ---- its body ----
  solid(plane){
    const {physics}=this.arena
    plane.solid={kind:'airliner',name:plane.name,p:plane.p,q:plane.q.clone(),s:plane.s,hulls:plane.hulls,mass:plane.mass,rail:this,plane,hold:25,active:false}
    physics.attach(plane.solid,true)
  }
  release(plane){
    if(plane.solid?.body)this.arena.physics.remove(plane.solid)
    plane.solid=null
    if(plane.jet)plane.jet.out=true
    plane.jet=null
  }
  bodies(){
    const {arena,traffic}=this,{viewer}=arena
    if(!viewer||!arena.physics?.attach)return
    let made=0
    for(const plane of traffic.planes){
      const d2=plane.p.distanceToSquared(viewer),{solid}=plane
      if(!solid){
        // A few at a time: the player may come round the corner to twenty of them.
        if(d2<NEAR*NEAR&&made<2){made++;this.solid(plane)}
      }else if(d2>LOSE*LOSE){arena.physics.remove(solid);plane.solid=null}
      else if(plane.state!=='docked'){
        solid.q.copy(plane.q)
        solid.body.setNextKinematicTranslation(plane.p)
        solid.body.setNextKinematicRotation(plane.q)
      }
    }
  }
  // Something has run into it, or came down on it.
  push(solid,impulse,point){
    const {plane}=solid
    if(!plane||plane.gone)return
    const force=impulse.length(),energy=force*force/(2*plane.mass)
    this.harm(plane,Math.sqrt(energy)*3+force/plane.mass*20,point,impulse)
  }

  // ---- hits ----
  gap(plane,p){
    near.copy(p).sub(plane.p).applyQuaternion(turn.copy(plane.q).conjugate())
    let least=Infinity
    for(const h of plane.hulls){
      at.copy(near).sub(h.p).applyQuaternion(turn.copy(h.q).conjugate())
      least=Math.min(least,distanceToBox(at,ZERO,h.s))
    }
    return least
  }
  event(kind,p,size,dir){
    if(!p||!size)return
    if(kind==='blast')this.blast(p,size)
    else if(kind==='pierce'||kind==='spark')this.shot(p,size*(kind==='pierce'?5:3),dir)
    else if(kind==='wellPulse')this.blast(p,34)
  }
  blast(p,radius){
    const {planes}=this.traffic
    for(let i=planes.length-1;i>=0;i--){
      const plane=planes[i],reach=radius+plane.wide
      if(!plane||plane.p.distanceToSquared(p)>reach*reach)continue
      const d=this.gap(plane,p)
      if(d>=radius)continue
      const power=100*radius/BOLT*(1-d/radius)**1.4
      if(power<2)continue
      // A structure takes the same blast right after this event.
      if(this.slow(plane))this.stand(plane)
      else this.harm(plane,power*1.25,p,way.subVectors(plane.p,p))
    }
  }
  shot(p,amount,dir){
    for(const plane of this.traffic.planes){
      if(plane.p.distanceToSquared(p)>(plane.wide+2)**2||this.gap(plane,p)>.55)continue
      return this.harm(plane,amount,p,dir?way.copy(dir).negate():null)
    }
  }
  slow(plane){return !AIR.has(plane.state)&&plane.v<4}
  harm(plane,amount,p,dir){
    plane.hp-=amount
    plane.wear=(plane.wear??0)+amount
    if(this.slow(plane)){
      if(plane.wear<SCRATCH)return
      const s=this.stand(plane),m=this.closest(s,p)
      if(m)this.arena.structures.strike(m,plane.wear,p.clone(),dir?dir.clone().normalize():null)
      return
    }
    const full=this.traffic.full(plane)
    if(AIR.has(plane.state)){
      if(plane.hp<=0)this.bringDown(plane,p,dir)
      else if(plane.hp<full*.72||amount>30)this.kindle(plane,p)
    }else if(plane.hp<full*.4||amount>60)plane.v>FAST?this.crash(plane,p,dir):this.halt(plane)
    else if(plane.wear>SCRATCH)this.halt(plane)
  }
  closest(s,p){
    let best=null,least=Infinity
    for(const m of s.members){
      if(!m.standing)continue
      const d=m.p.distanceToSquared(p)-m.s.lengthSq()*.12
      if(d<least){least=d;best=m}
    }
    return best
  }
  // The engine that is nearest to the hit.
  kindle(plane,p){
    if(plane.jet)return
    const engine=plane.engines.reduce((a,b)=>at.set(b.x,b.y,b.z).applyQuaternion(plane.q).add(plane.p).distanceToSquared(p??plane.p)<
      way.set(a.x,a.y,a.z).applyQuaternion(plane.q).add(plane.p).distanceToSquared(p??plane.p)?b:a)
    plane.jet={p:plane.p.clone(),dir:vec(),out:false,at:vec(engine.x,engine.y,engine.z+engine.r*2)}
    this.flame(plane.jet,plane.p,plane.q,headingOf(plane,ahead))
    this.arena.emit('petrolBurn',plane.jet.p.clone(),4,plane.jet.dir,plane.jet)
    this.arena.emit('planeHit',plane.jet.p.clone(),TYPES[plane.type].r,null,plane)
    plane.unpaid=!!this.arena.unpaid
    this.burning.push(plane)
  }
  flame(jet,p,q,to){
    jet.p.copy(jet.at).applyQuaternion(q).add(p)
    jet.dir.copy(to).negate()
    jet.dir.y+=.12
  }

  // ---- the ways it can end ----
  // Out of the hands of the tower. Its stand and its lane stay taken by the wreck.
  lose(plane,structure){
    const {traffic,arena}=this,spot=plane.stand&&traffic.stands.get(plane.stand.id),alley=plane.stand&&traffic.alleys[plane.stand.lane]
    this.release(plane)
    plane.gone=true
    traffic.planes.splice(traffic.planes.indexOf(plane),1)
    for(const strip of traffic.strips)strip.across.delete(plane)
    const inside=!AIR.has(plane.state)&&plane.p.z<930
    if(spot?.plane===plane)Object.assign(spot,plane.state==='docked'||inside&&spot.state!=='arriving'?{plane:null,state:'blocked',since:traffic.time}:{plane:null,state:'free',since:traffic.time})
    const wreck={structure,type:plane.type,name:plane.name,p:plane.p.clone(),since:traffic.time,spot:spot?.state==='blocked'?spot:null,alley:null,lost:true,paid:false,unpaid:!!arena.unpaid}
    if(alley?.plane===plane){
      alley.plane=inside?wreck:null
      if(inside)wreck.alley=alley
    }
    this.wrecks.push(wreck)
    return wreck
  }
  // On its wheels.
  stand(plane){
    this.lose(plane,null)
    const s=settle(this.arena,plane)
    this.wrecks.at(-1).structure=s
    if(!s.def.cargo)this.escape.open(plane,s)
    return s
  }
  halt(plane){
    if(plane.state==='halt')return
    plane.state='halt'
    plane.since=0
    if(plane.hp<this.traffic.full(plane)*.6)this.kindle(plane,plane.p)
  }
  // Off its wheels at the speed that it has.
  crash(plane,p,dir){
    const {arena}=this
    headingOf(plane,ahead)
    v.copy(ahead).multiplyScalar(plane.v)
    if(dir)v.addScaledVector(way.copy(dir).setY(0).normalize(),3)
    v.y=1.4
    spin.set(0,arena.range(-.5,.5),0).addScaledVector(ahead,arena.range(-.35,.35))
    const w=fall(arena,plane,v,spin,{})
    this.falls.push({w,type:plane.type,since:0,v:v.clone(),roll:0,ground:true,jet:null,wreck:this.lose(plane,w.structure),smash:arena.range(.25,.7)})
    this.pay(plane.type,w.structure,plane.p)
    arena.emit('planeCrash',plane.p.clone(),TYPES[plane.type].span*.25,v.clone(),w)
  }
  bringDown(plane,p,dir){
    const {arena}=this
    if(plane.state==='falling')return
    if(!inWorld(plane.p.x,plane.p.z,EDGE)){
      this.pay(plane.type,plane,plane.p)
      arena.emit('planeFall',plane.p.clone(),TYPES[plane.type].span*.2,null,plane)
      return this.distant(plane,arena.range(-1.2,1.2))
    }
    const wing=wingAt(plane,p)??(arena.random()<.55?arena.random()<.5?'wingL':'wingR':null),legs=plane.pose.gear>.6
    headingOf(plane,ahead)
    v.copy(ahead).multiplyScalar(plane.v)
    v.y=plane.vy
    const side=wing==='wingL'?1:-1,roll=wing?side*arena.range(...ROLL):arena.range(-.3,.3)
    if(wing){
      const loose=fall(arena,plane,at.copy(v).multiplyScalar(.82).addScaledVector(way.set(-side,0,0).applyQuaternion(plane.q),7).setY(v.y+5),
        spin.copy(ahead).multiplyScalar(-roll*2.4).add(arena.scatter(.6)),{legs:false,only:wing})
      loose.structure.down=true
    }
    const w=fall(arena,plane,v,spin.copy(ahead).multiplyScalar(roll*.4),{legs,without:wing})
    w.body.setGravityScale(LIFT,true)
    const jet=plane.jet??{p:plane.p.clone(),dir:vec(),out:false,at:vec(wing?-side*TYPES[plane.type].r:0,TYPES[plane.type].axis,0)}
    if(!plane.jet)arena.emit('petrolBurn',jet.p.clone(),6,jet.dir,jet)
    jet.at.sub(w.com)
    plane.jet=null
    this.falls.push({w,type:plane.type,since:0,v:v.clone(),roll,ground:false,jet,plane,wreck:this.lose(plane,w.structure),smash:0})
    this.pay(plane.type,w.structure,plane.p)
    arena.emit('steelBreak',(p??plane.p).clone(),8,dir??null,w.members[0])
    arena.emit('planeFall',plane.p.clone(),TYPES[plane.type].span*.2,v.clone(),w)
  }
  // Out over the sea there is no solver. It falls by itself until it hits the water.
  distant(plane,roll){
    const {traffic}=this,spot=plane.stand&&traffic.stands.get(plane.stand.id)
    if(spot?.plane===plane)Object.assign(spot,{plane:null,state:'free',since:traffic.time})
    headingOf(plane,ahead)
    if(!plane.jet)this.kindle(plane,plane.p)
    Object.assign(plane,{state:'falling',stand:null,roll,fall:ahead.clone().multiplyScalar(plane.v).setY(plane.vy)})
  }
  sink(plane,dt){
    const {arena}=this,{fall:u,p,q}=plane
    plane.was.p.copy(p)
    plane.was.q.copy(q)
    u.y-=9.81*(1-LIFT)*dt
    p.addScaledVector(u,dt)
    headingOf(plane,ahead)
    spin.crossVectors(ahead,way.copy(u).normalize()).multiplyScalar(.9).addScaledVector(ahead,plane.roll)
    const angle=spin.length()*dt
    if(angle>1e-6)q.premultiply(turn.setFromAxisAngle(spin.normalize(),angle)).normalize()
    if(p.y>(onLand(p.x,p.z)?arena.streetHeight?.(p)??0:WATER)+1)return
    arena.emit(onLand(p.x,p.z)?'planeCrash':'splash',p.clone(),TYPES[plane.type].span*.3,u.clone(),plane)
    arena.emit('planeSunk',p.clone(),TYPES[plane.type].span*.3,u.clone(),plane)
    plane.hp=0
    this.traffic.vanish(plane)
  }
  pay(type,structure,p){
    const {arena}=this
    if(structure.down)return
    structure.down=true
    if(arena.unpaid)return
    arena.award?.(p.clone(),pointsOf(type),'structure')
    arena.score?.destroy(structure)
    arena.response?.report?.(alarmOf(type))
  }

  // ---- one step ----
  step(dt){
    this.bodies()
    for(let i=this.burning.length-1;i>=0;i--){
      const plane=this.burning[i],{jet}=plane
      if(plane.gone||!jet){this.burning.splice(i,1);continue}
      this.flame(jet,plane.p,plane.q,headingOf(plane,ahead))
      if(!AIR.has(plane.state))continue
      plane.hp-=DRAIN*dt
      if(plane.hp<=0)blame(this.arena,plane.unpaid,()=>this.bringDown(plane,jet.p,null))
    }
    for(let i=this.traffic.planes.length-1;i>=0;i--)if(this.traffic.planes[i].state==='falling')this.sink(this.traffic.planes[i],dt)
    for(const plane of this.traffic.planes)if(plane.state==='halt'&&plane.v<.05&&plane.since>.4){this.stand(plane);break}
    if(this.falls.length)this.advance(dt)
    this.escape.step(dt)
    this.settle()
    this.tornado()
  }
  // Where a wing is missing the rest rolls over, and its nose follows the way down.
  advance(dt){
    const {arena}=this
    for(let i=this.falls.length-1;i>=0;i--){
      const f=this.falls[i],{w}=f
      f.since+=dt
      const whole=w.body&&arena.structures.wrecks.has(w)
      if(whole){
        v.copy(w.body.linvel())
        if(f.jet)this.flame(f.jet,w.p,w.q,way.copy(v).normalize())
      }
      if(!whole&&f.plane&&f.w.p.y>25&&!inWorld(f.w.p.x,f.w.p.z,EDGE)){
        this.falls.splice(i,1)
        this.resume(f)
        continue
      }
      if(!whole||f.since>45||w.submerged||f.since>.15&&(f.ground?f.since>f.smash:slowed(v,f.v))){
        this.falls.splice(i,1)
        blame(arena,f.wreck.unpaid,()=>this.impact(f,whole))
        continue
      }
      f.v.copy(v)
      if(f.ground)continue
      headingOf(w,ahead)
      spin.crossVectors(ahead,way).multiplyScalar(1.5).addScaledVector(ahead,f.roll)
      const now=toVec(w.body.angvel()),k=damp(0,1,1.4,dt)
      w.body.setAngvel(now.lerp(spin,k),true)
    }
  }
  // A falling body that has left the world goes on as a picture of itself.
  resume(f){
    const {plane,w}=f
    if(f.jet)f.jet.out=true
    plane.p.copy(w.p).sub(at.copy(w.com).applyQuaternion(w.q))
    plane.q.copy(w.q)
    Object.assign(plane,{gone:false,state:'approach',v:f.v.length(),vy:f.v.y,stand:null})
    this.traffic.planes.push(plane)
    this.distant(plane,f.roll)
    plane.fall.copy(f.v)
  }
  impact(f,whole){
    const {arena}=this,{w,type}=f,p=w.p.clone(),t=TYPES[type],ground=arena.streetHeight?.(p)??0
    if(f.jet)f.jet.out=true
    f.wreck.p.copy(p)
    if(whole&&w.body){
      w.body.setGravityScale(1,true)
      smash(arena,w,p.clone().setY(Math.max(ground,p.y-t.r)),f.ground?3:4)
    }
    if(w.submerged){arena.emit('splash',p.clone(),t.r*4);return}
    if(!f.ground)arena.emit('planeCrash',p.clone().setY(ground),t.span*.35,f.v.clone(),w)
    arena.emit('ignite',p.clone().setY(ground+1),t.r*2)
    arena.emit('fire',p.clone().setY(ground+.1),2.6)
    arena.wildfire?.ignite(p.clone().setY(ground),t.span*.5)
  }
  // The points for one that burned down on its stand.
  settle(){
    for(const wreck of this.wrecks)if(!wreck.paid&&wreck.structure?.down){
      wreck.paid=true
      if(!this.arena.unpaid&&!wreck.unpaid)this.arena.award?.(wreck.p.clone(),Math.round(pointsOf(wreck.type)*.6),'structure')
    }
  }
  tornado(){
    const {arena,traffic}=this,storm=arena.disasters?.active
    if(storm?.kind!=='tornado'||!storm.p)return
    for(const plane of traffic.planes)if((plane.p.x-storm.p.x)**2+(plane.p.z-storm.p.z)**2<TORNADO*TORNADO){
      blame(arena,!arena.disasters.paid,()=>AIR.has(plane.state)?this.bringDown(plane,null,null):plane.v>FAST?this.crash(plane,plane.p,null):this.stand(plane))
      break
    }
  }
  // Takes a wreck off the field for good.
  clear(wreck){
    const {arena,traffic}=this
    this.wrecks.splice(this.wrecks.indexOf(wreck),1)
    if(wreck.structure){
      clearAway(arena,wreck.structure)
      wreck.structure.down=true
    }
    if(wreck.spot)Object.assign(wreck.spot,{state:'free',since:traffic.time})
    if(wreck.alley?.plane===wreck)wreck.alley.plane=null
  }
}
const ZERO=vec()
