import {clamp,vec} from './common.js'
import {MOOD,begin,goTo} from './crowd-mood.js'
import {chance} from './crowd-attitude.js'
import {shoreCurb} from './crowd-streets.js'

// What people do with one another, and with a parked car when it bangs. All
// chances follow from who they are and from the clock. Nothing here draws from
// the random streams of the routes.
const sq=(x,z)=>x*x+z*z
const free=a=>a.role==='civilian'&&!(a.panic>0||a.act||a.spot||a.exit||a.crossing||a.partner||a.friend||a.escort||
  a.indoor||a.airborne||a.injury||a.evacuating||a.strip||a.down>0||a.limp>0||a.wait>0)&&a.from&&a.dusted<a.clock.now

// Two who meet at a corner stop for a talk. One stays where they are, the
// other one comes over.
const NEAR=2.8,APART=1.02,TALKS=.13
let best=null,nearest=0,asker=null
function consider(b){
  const d2=sq(b.p.x-asker.p.x,b.p.z-asker.p.z)
  if(b===asker||d2>=nearest||!free(b))return
  nearest=d2
  best=b
}
export function meet(crowd,a){
  const n=a.id*131+Math.floor(crowd.time*.7)
  if(chance(n)>TALKS||!free(a))return
  asker=a
  best=null
  nearest=NEAR*NEAR
  crowd.nearby(a.p,NEAR,consider)
  const b=best,d=Math.sqrt(nearest)
  best=asker=null
  if(!b||d<.05)return
  const seconds=8+chance(n+7)*17,k=APART/d
  a.friend=b
  b.friend=a
  begin(b,MOOD.TALKING,seconds,eyes(a))
  goTo(a,vec(b.p.x+(a.p.x-b.p.x)*k,a.p.y,b.p.z+(a.p.z-b.p.z)*k),MOOD.TALKING,seconds,eyes(b).clone())
}
// Two who are out together: whoever comes to a corner first decides, and the
// other one goes the same way, or stops beside them.
const LOST=26
export function together(a){
  const b=a.mate
  if(b.dead||b.injury||b.panic>0||sq(a.p.x-b.p.x,a.p.z-b.p.z)>LOST*LOST){
    a.mate=null
    if(b.mate===a)b.mate=null
    return false
  }
  if(b.from!==a.from||b.friend||!(a.from.open||a.from.links).includes(b.dest))return false
  a.dest=b.dest
  if(b.act!==MOOD.WATCHING&&b.spotAct!==MOOD.WATCHING||!(b.act||b.spot)){
    a.wait=Math.max(0,b.wait)
    return true
  }
  const {x,z}=b.spot??b.p,look=b.spotLook??b.look,d=Math.sqrt(sq(look.x-x,look.z-z))||1
  goTo(a,vec(x+(look.z-z)/d*BESIDE_THEM,a.p.y,z-(look.x-x)/d*BESIDE_THEM),MOOD.WATCHING,Math.max(4,b.spot?b.spotFor:b.wait),look.clone())
  return true
}
// Where people gather, and along the water, many stay for a while: they stand
// somewhere around the corner that they came to and look at what there is.
const TRIES=3,BESIDE_THEM=.85
export function rest(crowd,a,place,rng){
  if(rng()>place.share||!free(a))return false
  for(let i=0;i<TRIES;i++){
    const x=place.x+(rng()*2-1)*place.rx,z=place.z+(rng()*2-1)*place.rz
    at.set(x,a.p.y,z)
    // Nobody climbs over a wall or through a stall to get there.
    if(shoreCurb(x,z)<.6||crowd.occupied(at,.5,a)||place.solids?.blocked(a.p.x,a.p.z,x,z,.35))continue
    const middle=!place.dx&&!place.dz,look=middle?vec(place.x,a.p.y+1.4,place.z):vec(x+place.dx*40,place.y??-1,z+place.dz*40)
    goTo(a,at.clone(),rng()<.16?MOOD.FILMING:MOOD.WATCHING,5+rng()*22,look)
    return true
  }
  return false
}
const at=vec()
const eyes=a=>at.set(a.p.x,a.p.y+1.52*a.style.size,a.p.z)
// Whoever is left standing looks after the other one, and then goes on too.
export function leaveFriend(a){
  const b=a.friend
  if(!b)return
  a.friend=null
  if(b.friend!==a)return
  b.friend=null
  if(b.act===MOOD.TALKING)b.wait=Math.min(b.wait,.5+b.trait)
}

// Somebody who can hardly walk is taken by the arm. The one who helps walks
// beside them, on whichever side they are already.
const BESIDE=.47
export function takeArm(a,b){
  a.escort=b
  b.escort=a
  const left=(b.p.x-a.p.x)*a.face.z-(b.p.z-a.p.z)*a.face.x
  a.grip=left<0?-1:1
  b.grip=-a.grip
}
export function part(a){
  const b=a.escort
  if(!b)return
  a.escort=null
  if(b.escort===a)b.escort=null
}
// Steers the one who helps. Returns false once they are on their own again.
export function accompany(crowd,a,wish){
  const b=a.escort,x=b.p.x-a.p.x,z=b.p.z-a.p.z
  if(b.escort!==a||b.limp<=0||b.dead||b.indoor||b.airborne||b.down>0||x*x+z*z>9){
    part(a)
    a.from=null
    a.dest=crowd.nearest(a.p)
    return false
  }
  const side=-a.grip*BESIDE
  wish.set(b.v.x+(x+b.face.z*side)*3,0,b.v.z+(z-b.face.x*side)*3)
  crowd.avoid(a,wish,false)
  wish.clampLength(0,3.4)
  return true
}

// Some do not run from a bang at a distance but get down behind a parked car.
const REACH=9,HIDES=.16
export function hide(crowd,a){
  const {p,threat}=a,d=Math.sqrt(sq(p.x-threat.x,p.z-threat.z))
  if(a.trait*11%1>HIDES||d<14||d>60||a.strip||a.crossing||a.exit||a.spot)return false
  const {road}=crowd,list=road.around(p)
  if(!list)return false
  let found=null,most=REACH*REACH
  for(let i=0;i<list.length;i++){
    const car=road.cars[list[i]]
    if(!car?.parked||car.wrecked||car.active)continue
    const d2=sq(car.p.x-p.x,car.p.z-p.z)
    if(d2<most){most=d2;found=car}
  }
  if(!found)return false
  // The far side of the car, seen from the danger, but never the open lane.
  const c=found.p,x=c.x-threat.x,z=c.z-threat.z,across=found.axis!==1
  const [wide,long]=across?[x,z]:[z,x],beside=Math.abs(wide)>Math.abs(long)*.35
  const w=beside?Math.sign(wide)*(found.s.x*.5+.62):clamp((across?p.x-c.x:p.z-c.z),-.5,.5)
  const l=beside?clamp((across?p.z-c.z:p.x-c.x)*.4,-.9,.9):Math.sign(long)*(found.s.z*.5+.62)
  const spot=across?vec(c.x+w,p.y,c.z+l):vec(c.x+l,p.y,c.z+w)
  goTo(a,spot,MOOD.SHELTERING,4+a.trait*6,threat.clone())
  return true
}
