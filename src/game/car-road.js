import R from '@dimforge/rapier3d-simd-compat'
import {vec,quat} from './common.js'
import {massOf} from './physics.js'

// What the vehicle of the player does to everybody else on the road. Runs only
// while the player drives.

const NEAR=(1<<16)|(1|2)
// Things that never come loose as a whole.
const FIXED={ground:true,tower:true,ruin:true,bridge:true,boat:true,falling:true,section:true}
const found=[],centre=vec(),turn=quat(),v=vec(),other=vec(),box=new R.Cuboid(1,1,1)
let targets=null
const note=c=>{
  const o=targets.get(c.handle)
  if(o&&!o.active&&o.collider&&!o.military&&!FIXED[o.kind]&&!found.includes(o))found.push(o)
  return true
}
// The same threshold as in Arena.collision(): a tree holds longer than a sign.
function yields(craft,o){
  const speed2=v.lengthSq()
  if(o.vehicle)return other.set(0,0,-o.velocity).applyQuaternion(o.q).sub(v).lengthSq()>.8
  return .5*speed2/(1/craft.obj.mass+1/massOf(o))>(o.kind==='tree'?3:.8)
}
// Street furniture and guided cars weigh infinitely much for the solver until the
// first blow has been counted. That stops nobody on foot, but a car at speed would
// stand still at a litter bin. Whatever it reaches in this step comes loose first.
export function clearRoad(arena,{obj},dt){
  const {body,s}=obj,{scene}=arena.physics
  v.copy(body.linvel())
  const speed=v.length()
  if(speed<.9)return
  turn.copy(body.rotation())
  other.set(0,0,-1).applyQuaternion(turn)
  const along=Math.abs(v.dot(other))
  box.halfExtents.x=s.x*.5+Math.sqrt(Math.max(0,speed*speed-along*along))*dt*.5
  box.halfExtents.y=(s.y-.3)*.5
  box.halfExtents.z=s.z*.5+along*dt*.6
  centre.copy(body.translation()).addScaledVector(v,dt*.6)
  centre.y+=.15
  targets=arena.physics.targets
  scene.intersectionsWithShape(centre,turn,box,note,undefined,NEAR,undefined,body)
  targets=null
  for(const o of found)if(yields({obj},o)){
    arena.activate(o)
    if(!o.vehicle&&!o.hit){
      o.hit=true
      arena.award(o.p,60)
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
