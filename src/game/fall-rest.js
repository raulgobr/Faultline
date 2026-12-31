import {vec} from './common.js'
import {HIP,SHOULDER,CHEST,JOINTS} from './ragdoll.js'
import {floorAt} from './fall-ground.js'
import {onSofa} from './tenants.js'

// Bodies at rest are not calculated. What carries them may go away all the
// same: a storey breaks, a crater opens, a car drives off. So each of them has
// a look every few ticks, and falls again when nothing holds it any more.
const EVERY=12
// Metres that the floor may sink, the height above it from which on something
// else can carry the body, and how far below the body that is looked for.
const SINKS=.06,PERCHED=.16,BELOW=.4
const DOWN=vec(0,-1,0),from=vec()

// What is known about the place where a body came to rest.
class Rest{
  constructor(){
    // Below the hips and below the chest: the floor, and is there something
    // else on it that carries them?
    this.floor=new Float64Array(2)
    this.on=[false,false]
    this.car=null
    this.x=this.z=0
    // On the sofa where they sat, see Ground.sofa().
    this.sofa=false
  }
}
// The lowest point of the hips or of the chest.
function below({p,radius},k){
  if(k)from.set(p[CHEST*3],p[CHEST*3+1]-radius[CHEST],p[CHEST*3+2])
  else from.set((p[0]+p[3])*.5,Math.min(p[1],p[4])-radius[HIP],(p[2]+p[5])*.5)
  return from
}
function carried(crowd,floor){
  from.y+=.12
  const hit=crowd.arena.physics?.ray?.(from,DOWN,BELOW,null,true,true)
  return !!hit&&hit.p.y>floor+.08
}
export function remember(crowd,a){
  const f=a.ragdoll,rest=f.rest??=new Rest(),car=f.ground?.hit
  let on=false
  for(let k=0;k<2;k++){
    const {x,y,z}=below(f.body,k),floor=rest.floor[k]=floorAt(crowd,a.indoor,x,y+.1,z)
    on||=y-floor>PERCHED
    rest.on[k]=y-floor>PERCHED&&carried(crowd,floor)
  }
  rest.car=on&&car&&Math.hypot(car.p.x-a.p.x,car.p.z-a.p.z)<car.s.z*.5+.4?car:null
  if(rest.car){rest.x=car.p.x;rest.z=car.p.z}
  rest.sofa=on&&!!a.tenant&&onSofa(a.tenant)
}
// Is what carried this body still there?
export function holds(crowd,a){
  const {rest,body}=a.ragdoll
  if(!rest)return true
  if(rest.car)return Math.abs(rest.car.p.x-rest.x)+Math.abs(rest.car.p.z-rest.z)<.05
  if(rest.sofa&&!(a.tenant&&onSofa(a.tenant)))return false
  let still=false
  for(let k=0;k<2;k++){
    const {x,y,z}=below(body,k),floor=floorAt(crowd,a.indoor,x,y+.1,z)
    if(floor<rest.floor[k]-SINKS)return false
    if(rest.on[k]&&carried(crowd,floor))still=true
  }
  // One end of the body may lie over an edge.
  return still||!rest.on[0]&&!rest.on[1]
}
export function watch(falls,tick){
  const {crowd,down,moving}=falls
  for(const a of down)
    if((a.id+tick)%EVERY===0&&!moving.has(a)&&!a.carried&&!holds(crowd,a))falls.wake(a)
}

// Far away, and when too many fall at once, nobody calculates how a wounded
// person goes down. They sink into a pose in this many seconds.
const SINKING=.9
// Poses in which the calculated ones come to rest when the left leg or the left
// arm is hurt. For every joint the metres from the hips to the right, up from
// the ground and towards the head.
const POSES=[
  [.09,.11,0,-.09,.11,0,0,.27,-.4,-.18,.45,-.26,-.39,.08,-.48,-.18,.11,-.54,-.36,.06,-.61,-.14,.06,-.67,
    .19,.13,.4,-.19,.12,.4,.11,.06,.12,-.16,.05,.11,-.07,.27,0,-.14,.28,-.08,0,.12,.21,0,.16,.66],
  [.09,.11,-.01,-.09,.11,.01,-.04,.18,-.42,-.15,.43,-.29,-.33,.09,-.74,-.16,.1,-.58,-.41,.06,-.85,-.15,.05,-.71,
    .19,.12,.41,-.19,.13,.43,.11,.05,.13,-.14,.05,.14,-.15,.14,.26,.09,.24,.11,0,.12,.22,0,.13,.68]]

class Sinking{
  constructor(){
    this.from=new Float64Array(JOINTS*3)
    this.to=new Float64Array(JOINTS*3)
    this.t=1
  }
}
// On the back, with the head where the back was. `limb` is the hurt joint and
// `side` is 1 for the left one.
export function sink(crowd,a,limb,side){
  const f=a.ragdoll,way=f.sinking??=new Sinking(),{p,size}=f.body,{to}=way
  const pose=POSES[limb<SHOULDER?0:1],ux=-a.face.x,uz=-a.face.z,px=(p[0]+p[3])*.5,pz=(p[2]+p[5])*.5
  for(let i=0;i<JOINTS;i++){
    const j=i*3,k=(side||i>=CHEST?i:i^1)*3,x=pose[k]*(side?size:-size),z=pose[k+2]*size
    to[j]=px+uz*x+ux*z;to[j+2]=pz-ux*x+uz*z
    to[j+1]=floorAt(crowd,a.indoor,to[j],a.p.y+.3,to[j+2])+pose[k+1]*size
  }
  way.from.set(p)
  way.t=0
}
export function sinking(crowd,a,dt){
  const f=a.ragdoll,way=f.sinking
  if(!way||way.t>=1)return
  way.t=Math.min(1,way.t+dt/SINKING)
  const {from,to}=way,{p}=f.body,k=way.t*way.t*(3-2*way.t)
  for(let i=0;i<p.length;i++)p[i]=from[i]+(to[i]-from[i])*k
  for(let n=0;n<3;n++)f.body.lengths()
  if(way.t>=1)remember(crowd,a)
}
