import R from '@dimforge/rapier3d-simd-compat'
import {vec,quat,part,placed,UP,MAT as M} from '../common.js'
import {displayed} from '../motion.js'
import {gravity} from '../gravity.js'
import {blame} from '../score.js'
import {TAG} from '../tracks.js'
import {placeMoving,withCloseUp} from './pier-models.js'
import {CAR,piece} from './pier-shapes.js'

// The train of the wooden coaster: beads on a line, driven by their weight. It
// waits at the platform, is pulled up the first hill by a chain and rolls home.
// Where a span of the track is gone it flies off as it was going, and every car
// is then an ordinary loose body.
const GAP=3.25                    // metres from one car to the next
const CHAIN=4.4,BRAKES=3.1        // m/s on the lift hill and into the station
const FRICTION=.21,AIR=.0011,CRAWL=4.2
const CATCH=1.9,DRAG=.3           // how hard chain and brakes hold it without current
const WAIT=11                     // seconds at the platform
const MASS=1.3
const PRICE=600
const FOUND=(64<<16)|1            // shots and beams find it, nothing bumps into it
const COLORS=[0xc9503d,0xe2a93b,0x3f9a96,0xc9503d]

const at=vec(),spot=vec(),turn=quat()

function model(color,first){
  const parts=[piece('coasterCar',color,M.METAL),piece('coasterSeats',0x3a2f2b,M.PLAIN),
    part(0,.42,1.5,.18,.1,.5,0x3b3d40,M.METAL)]
  if(first)parts.push(part(0,.62,-1.36,.34,.2,.1,0xffe2a0,M.GLOW))
  // From close by the shell brings its own lamps and coupling.
  return withCloseUp(parts,parts.slice(0,2))
}

export class Train{
  // `spans` tells for each stretch of track where it ends (in metres of the
  // line) and what carries it: {to,def,id}. See pier-coaster.js, and pier-rides.js
  // for `holds` and `foreign`.
  constructor(arena,{line,spans,station,lift,brakes,holds,foreign,cars=4}){
    this.arena=arena
    Object.assign(this,{line,spans,station,lift,brakes,holds,foreign})
    this.kind='falling'
    this.ride=true
    this.active=true
    this.name='Wild Heron'
    this.s=vec(1.5,1.4,CAR.length)
    this.mass=MASS
    this.at=station
    this.v=0
    this.wait=WAIT*.5
    this.lit=true                 // whether it has current, see pier-rides.js
    this.empty=false              // after a crew has helped everybody out of it
    this.gone=false
    this.broken=new Uint8Array(spans.length)
    this.cars=Array.from({length:cars},(_,i)=>({p:vec(),q:quat(),parts:model(COLORS[i%4],i===0),s:this.s,body:null}))
    this.middle=line.place(line.length*.37,vec())
    this.p=this.cars[0].p
    this.pose()
    if(arena.physics?.scene)this.embody()
  }
  embody(){
    const ph=this.arena.physics
    for(const c of this.cars){
      c.body=ph.scene.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(c.p.x,c.p.y+.6,c.p.z).setRotation(c.q))
      c.collider=ph.scene.createCollider(R.ColliderDesc.cuboid(.75,.62,CAR.length*.5).setCollisionGroups(FOUND),c.body)
      ph.targets.set(c.collider.handle,this)
    }
  }
  disembody(){
    const ph=this.arena.physics
    for(const c of this.cars)if(c.body){
      ph.targets.delete(c.collider.handle)
      ph.scene.removeRigidBody(c.body)
      c.body=c.collider=null
    }
  }
  // On its chain or before its brakes. At the platform everybody gets off.
  get stuck(){return !this.lit&&!this.v&&!this.gone&&!this.empty&&this.at!==this.station}
  pose(){
    for(let i=0;i<this.cars.length;i++)this.line.place(this.at-i*GAP,this.cars[i].p,this.cars[i].q)
  }
  spanAt(s){
    const {spans,line}=this,t=(s%line.length+line.length)%line.length
    for(let i=0;i<spans.length;i++)if(t<spans[i].to)return i
    return 0
  }

  step(dt,near,check){
    if(this.gone)return
    // Whoever is far away sees it stand still, but not in the air.
    if(!near||this.wait>0){
      if(near&&this.lit)this.wait-=dt
      if(check)this.stand()
      return
    }
    if(check)this.survey()
    this.drive(dt)
    this.at+=this.v*dt
    if(this.at>=this.line.length+this.station)this.arrive()
    this.pose()
    for(let i=0;i<this.cars.length;i++){
      const c=this.cars[i]
      if(this.broken[this.spanAt(this.at-i*GAP)])return this.fall(i)
      if(c.body){
        c.body.setNextKinematicTranslation(at.set(0,.6,0).applyQuaternion(c.q).add(c.p))
        c.body.setNextKinematicRotation(c.q)
      }
    }
  }
  drive(dt){
    const {line,at:s,lift,brakes}=this
    // Without current the chain stands still and the brakes are shut. In between
    // the train needs nobody.
    if(!this.lit&&(s<lift||s>brakes)){
      this.v=Math.max(0,this.v-(this.v*CATCH+DRAG)*dt)
      return
    }
    // The weight of all cars pulls, not only that of the first.
    let slope=0
    for(let i=0;i<this.cars.length;i++)slope+=line.slope(s-i*GAP)
    slope/=this.cars.length
    this.v-=(gravity*slope+FRICTION+AIR*this.v*this.v)*dt
    if(s<lift)this.v+=(CHAIN-this.v)*Math.min(1,2.5*dt)
    else if(s>brakes)this.v+=(BRAKES-this.v)*Math.min(1,1.9*dt)
    else this.v=Math.max(CRAWL,this.v)
  }
  arrive(){
    this.at=this.station
    this.v=0
    this.wait=WAIT
  }
  // At the platform, or wherever it was when the player went away.
  stand(){
    for(let i=0;i<this.cars.length;i++){
      const {def,id}=this.spans[this.spanAt(this.at-i*GAP)]
      if(!this.holds(this.arena,def,id))return this.fall(i)
    }
  }
  // The track under this car is gone.
  fall(i){
    const {def}=this.spans[this.spanAt(this.at-i*GAP)]
    blame(this.arena,this.foreign(this.arena,def),()=>this.derail(i))
  }
  survey(){
    const {spans,broken,arena}=this
    for(let i=0;i<spans.length;i++)if(!broken[i]&&!this.holds(arena,spans[i].def,spans[i].id))broken[i]=1
  }

  damage(p,radius=1,dir=null){
    if(radius<1)return
    this.derail(0,dir)
  }
  blast(p,radius){
    if(this.gone)return
    for(const c of this.cars)if(c.p.distanceTo(p)<radius*.7+1)return this.derail(0,at.subVectors(c.p,p).setY(1).normalize().clone())
  }
  // All cars leave the rails together: the couplings hold a little longer than
  // the wood. The first one is thrown the most.
  derail(first=0,push=null){
    const {arena,cars}=this
    if(this.gone)return
    this.gone=true
    this.disembody()
    for(let i=0;i<cars.length;i++){
      const c=cars[i],v=vec(0,0,-1).applyQuaternion(c.q).multiplyScalar(this.v)
      if(push)v.addScaledVector(push,4)
      v.y=Math.max(v.y,-6)
      const o={kind:'rubble',ride:true,rubble:true,active:true,p:vec(0,.62,0).applyQuaternion(c.q).add(c.p),q:c.q.clone(),
        s:vec(1.5,1.24,CAR.length),mass:MASS,parts:placed(c.parts,vec(0,-.62,0))}
      arena.addRubble(o,v,false)
      o.body.setAngvel(arena.scatter(i<=first?1.8:.7),true)
    }
    arena.award(cars[0].p,PRICE,'vehicle')
    arena.emit('trainDerail',cars[0].p.clone(),Math.min(9,3+this.v*.3),UP,null)
  }

  draw(scene,view,cast){
    if(this.gone)return
    const {eye}=scene
    for(const c of this.cars){
      const x=c.p.x-eye.x,y=c.p.y-eye.y,z=c.p.z-eye.z,far=x*x+y*y+z*z
      if(far>420*420)continue
      const {p,q}=displayed(c,view)
      if(scene.visible(x,y,z,2.4))placeMoving(scene,c.parts,p,q,scene.tracks.follow(c,p,q)*TAG,scene.closeTo(far,1.5))
      if(cast&&far<140*140)scene.shadowObjects.place(scene.model(c.parts),p,q)
    }
  }
}
