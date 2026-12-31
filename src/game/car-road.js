import R from '@dimforge/rapier3d-simd-compat'
import {vec,quat,clamp,UP} from './common.js'
import {massOf} from './physics.js'
import {crumple} from './traffic.js'

// What the vehicle of the player does to everybody else on the road. Runs only
// while the player drives.

const NEAR=(1<<16)|(1|2)
// Things that never come loose as a whole.
const FIXED={ground:true,tower:true,ruin:true,bridge:true,boat:true,falling:true,section:true}
const LIGHT=.15           // of the mass of the car: such things fly out of its way
const found=[],centre=vec(),turn=quat(),v=vec(),other=vec(),aside=vec(),box=new R.Cuboid(1,1,1)
let targets=null
const note=c=>{
  const o=targets.get(c.handle)
  if(o&&(!o.active||o.vehicle)&&o.collider&&!o.military&&!FIXED[o.kind]&&!found.includes(o))found.push(o)
  return true
}
// A car that is shoved rolls away. On blocked wheels it would stop a lighter one.
const ROLLS=.34
function release(o){
  if(o.shoved===o.body)return
  o.shoved=o.body
  for(const c of o.colliders){
    c.setFriction(ROLLS)
    c.setFrictionCombineRule(R.CoefficientCombineRule.Min)
  }
}
// The same threshold as in Arena.collision(): a tree holds longer than a sign.
function yields(craft,o){
  const speed2=v.lengthSq()
  if(o.vehicle)return other.set(0,0,-o.velocity).applyQuaternion(o.q).sub(v).lengthSq()>.8
  return .5*speed2/(1/craft.obj.mass+1/massOf(o))>(o.kind==='tree'?3:.8)
}
// Bins, signs and mailboxes tumble ahead and to the side on which they stood. Left in
// front of the bumper, they would be pushed into the next post, or lift the car. Of
// something tall only the foot is knocked away.
function bowlOver(arena,{obj},o,speed){
  const mass=massOf(o),tall=o.s.y>2.5
  if(speed<4||mass>LIGHT*obj.mass)return
  aside.crossVectors(v,UP).normalize()
  const side=Math.sign(other.subVectors(o.p,obj.p).dot(aside))||1
  o.body.setAngvel(other.copy(aside).multiplyScalar(tall?.5:-speed*.3),true)
  other.copy(v).multiplyScalar(tall?.6:1.12).addScaledVector(aside,side*(1.4+speed*.13))
  other.y+=tall?.5:1+speed*.08
  o.body.setLinvel(other,true)
  obj.body.applyImpulse(other.copy(v).multiplyScalar(-mass),true)
  arena.emit('impact',o.p.clone(),clamp(Math.sqrt(.5*mass)*speed*.24,1.1,4.7),v.clone().normalize().negate())
  o.noiseUntil=arena.time+.35
}
// A post costs a car its bumper, though it hardly slows it down.
function scratch(arena,{obj,strike,maxHp},o,speed){
  const amount=Math.min(.07,massOf(o)*speed*speed*9e-4)
  if(amount<.012)return
  if(!obj.vehicle)return strike(amount*maxHp*.5,obj.p)
  other.subVectors(o.p,obj.p).applyQuaternion(turn.invert())
  other.set(Math.max(-1,Math.min(1,other.x/obj.s.x*2))*obj.s.x*.4,-.1*obj.s.y,Math.sign(other.z)*obj.s.z*.5)
  turn.copy(obj.q)
  crumple(obj,other.applyQuaternion(turn).add(obj.p),centre.copy(v).normalize().negate(),amount)
  arena.physics.reshape(obj)
}
// Somebody was hit since the last step, see runDown() in hazards.js.
const body={p:null,mass:.08}
export function bump(arena,craft){
  const {obj}=craft,{tyres}=obj
  body.p=tyres.struck.p
  tyres.struck=null
  v.copy(obj.body.linvel())
  turn.copy(obj.q)
  obj.body.applyImpulse(other.copy(v).multiplyScalar(-body.mass*.8),true)
  scratch(arena,craft,body,v.length())
}
// Street furniture and guided cars weigh infinitely much for the solver until the
// first blow has been counted. That stops nobody on foot, but a car at speed would
// stand still at a litter bin. Whatever it is about to reach comes loose first.
export function clearRoad(arena,craft,dt){
  const {obj}=craft,{body,s}=obj,{scene}=arena.physics
  v.copy(body.linvel())
  const speed=v.length()
  // Pushing against something counts, standing does not.
  if(speed<.9&&Math.abs(obj.tyres.throttle)<.3)return
  turn.copy(body.rotation())
  other.set(0,0,-1).applyQuaternion(turn)
  const along=Math.abs(v.dot(other)),lead=.1+Math.min(.8,along*.05)
  box.halfExtents.x=s.x*.5+Math.sqrt(Math.max(0,speed*speed-along*along))*dt*.5
  box.halfExtents.y=(s.y-.3)*.5
  box.halfExtents.z=s.z*.5+lead*.5
  centre.copy(body.translation()).addScaledVector(v,lead*.5/Math.max(.9,speed))
  centre.y+=.15
  targets=arena.physics.targets
  scene.intersectionsWithShape(centre,turn,box,note,undefined,NEAR,undefined,body)
  targets=null
  for(const o of found){
    if(!o.active&&!yields(craft,o))continue
    if(!o.active)arena.activate(o)
    if(o.vehicle)release(o)
    else if(!o.hit){
      o.hit=true
      arena.award(o.p,60)
      bowlOver(arena,craft,o,speed)
      scratch(arena,craft,o,speed)
    }
  }
  found.length=0
}

// People leap out of the way sideways, whichever side is closer. A few freeze.
const EVERY=.1,LOOK=1.3,FROZEN=.1
const road={p:null,fx:0,fz:0,speed:0,half:0,wide:0,low:0,high:0},front=vec()
function jump(a){
  if(a.down>0||a.indoor||a.airborne||a.partner||a.p.y>road.high||a.p.y<road.low)return
  const dx=a.p.x-road.p.x,dz=a.p.z-road.p.z,along=dx*road.fx+dz*road.fz-road.half
  const side=dz*road.fx-dx*road.fz
  if(along<-1||along>2+road.speed*LOOK||Math.abs(side)>road.wide+.9)return
  const to=Math.abs(side)<.25?(a.id%2?1:-1):Math.sign(side),x=-road.fz*to,z=road.fx*to
  if(a.role==='civilian'){
    a.threat.set(a.p.x-x*3,a.p.y,a.p.z-z*3)
    a.panic=Math.max(a.panic,1.8)
    a.due=0
  }
  if(a.trait*13%1<FROZEN||a.v.x*x+a.v.z*z>3)return
  const leap=2.6+a.trait*1.8
  a.v.x=a.v.x*.3+x*leap
  a.v.z=a.v.z*.3+z*leap
}
// Whoever had to brake for it, or cannot get past it.
function honk(arena,craft){
  if(arena.time<craft.horn)return
  const {p}=craft.obj
  for(const car of arena.cars){
    if(car.active||!car.speed||!car.occupied)continue
    const dx=p.x-car.p.x,dz=p.z-car.p.z
    if(dx*dx+dz*dz>28*28)continue
    other.set(0,0,-1).applyQuaternion(car.q)
    if(dx*other.x+dz*other.z<0)continue
    if(!(car.accel<-2.4&&car.velocity>.5)&&!(car.velocity<.3&&car.obstacle<9))continue
    arena.emit('horn',car.p.clone(),1,null,car)
    craft.horn=arena.time+arena.range(.4,2)
    return
  }
}
export function warnOthers(arena,craft,dt){
  craft.look-=dt
  if(craft.look>0)return
  craft.look=EVERY
  honk(arena,craft)
  const {obj}=craft,speed=Math.hypot(craft.v.x,craft.v.z)
  if(speed<2.5||!arena.crowd?.nearby)return
  Object.assign(road,{p:obj.p,fx:craft.v.x/speed,fz:craft.v.z/speed,speed,half:obj.s.z*.5,wide:obj.s.x*.5,
    low:obj.p.y-obj.s.y*.5-1.9,high:obj.p.y+obj.s.y*.5})
  const reach=1.5+speed*LOOK*.5
  front.copy(obj.p)
  front.x+=road.fx*(road.half+reach)
  front.z+=road.fz*(road.half+reach)
  arena.crowd.nearby(front,reach+road.wide,jump)
}
