import {clamp} from './common.js'
import {courseAt} from './boats.js'
import {THRUST,along,paceAt} from './landing-course.js'

// Landing craft and the other boats keep clear of each other. Nearly every hull
// follows a line that is known, so nobody has to guess where it will be. A
// craft only takes a course that meets nobody, see forecast(). If somebody is
// held up after that, one of the two waits, see giveWay().
const HORIZON=30,AHEAD=13
// Metres of water between two hulls: in a plan, next to a hull that lies still,
// and so little that somebody has to wait.
const PLANNED=14,ALONGSIDE=3,NARROW=7
// A hull is a line from bow to stern with half its beam around it. The tug and
// its barge count as one.
const CRAFT={fore:10.5,aft:10.5,half:4.6},TOWED=56
const here={x:0,z:0,fx:1,fz:0},there={x:0,z:0,fx:1,fz:0},spot=new Float64Array(4)
const outline=b=>{
  const half=b.s.z*.5,fore=b.s.x*.5-half
  return {fore,aft:b.craft==='tug'&&b.radius>30?TOWED-half:fore,half}
}
// Water between two hulls whose middles are at `a` and `b`.
function between(a,b,one,two){
  const dx=b.x-a.x,dz=b.z-a.z,c=a.fx*b.fx+a.fz*b.fz,u=dx*a.fx+dz*a.fz,v=dx*b.fx+dz*b.fz,k=1-c*c
  let s=k>1e-4?clamp((u-c*v)/k,-one.aft,one.fore):0
  const t=clamp(c*s-v,-two.aft,two.fore)
  s=clamp(c*t+u,-one.aft,one.fore)
  return Math.hypot(dx+b.fx*t-a.fx*s,dz+b.fz*t-a.fz*s)-one.half-two.half
}

// Seconds in which a dead hull loses its way, and where nobody meets it.
const RUNS_ON=3.5,NOWHERE=1e6
const onCourse=b=>!b.fall&&b.course?.rate&&!b.free
// Where a boat is `ahead` seconds from now, `clock` on its own course. A wreck
// is out of the way once the water has closed over it.
function boatAt(b,ahead,clock,out){
  if(!onCourse(b)){
    const {fall}=b,run=fall?RUNS_ON*(1-Math.exp(-ahead/RUNS_ON)):b.moored?0:ahead
    out.x=fall&&b.age+ahead>fall.sinks?NOWHERE:b.p.x+b.v.x*run
    out.z=b.p.z+b.v.z*run
    out.fx=Math.cos(b.yaw)
    out.fz=-Math.sin(b.yaw)
    return
  }
  courseAt(b.course,clock,spot)
  const k=1/(Math.hypot(spot[2],spot[3])||1)
  out.x=spot[0]+b.drift.x
  out.z=spot[1]+b.drift.z
  out.fx=spot[2]*k
  out.fz=spot[3]*k
}

// Follows a course second by second as sail() in landing-craft.js does: with
// the bow or the stern first, at most `most` metres per second, less in a bend
// and near the end. It sets out after `delay` seconds.
function pilot(track,at,speed,most,delay,out){
  let s=at,v=Math.min(speed,most)
  return t=>{
    if(t>delay){
      v=Math.min(most,v+THRUST,paceAt(track,s))
      s+=v
    }
    along(track,s,out)
  }
}

// Everything afloat in the next half minute, second by second.
export function forecast(arena,self=null){
  const out=[],add=(hull,room,put)=>{
    const poses=[]
    for(let t=0;t<HORIZON;t++){
      put(t)
      poses.push({...there})
    }
    out.push({hull,room,poses,reach:(hull.fore+hull.aft+CRAFT.fore)*1.05+hull.half+CRAFT.half+room})
  }
  for(const o of arena.landings){
    if(o===self||!o.afloat)continue
    add(CRAFT,PLANNED,pilot(o.track,o.at,o.speed,o.most,Math.max(0,o.castsOff-arena.time),there))
  }
  const boat=b=>add(outline(b),b.moored?ALONGSIDE:PLANNED,t=>boatAt(b,t,b.clock+t*b.way,there))
  for(const b of arena.boats)if(b.afloat)boat(b)
  for(const b of arena.hulks)if(!b.under)boat(b)
  return out
}
// Would a craft on this course meet any of them?
export function clashes(course,others,most,delay=0,speed=most){
  const move=pilot(course,0,speed,most,delay,here)
  if(others.length)for(let t=0;t<HORIZON;t++){
    move(t)
    for(const {poses,hull,room,reach} of others){
      const at=poses[t]
      if((here.x-at.x)**2+(here.z-at.z)**2<reach*reach&&between(here,at,CRAFT,hull)<room)return true
    }
  }
  return false
}

// Does a boat that goes on, or one that stops from now on, get in the way? The
// two rates are those of sail() in fleet-motion.js.
function blocks(o,b,stops){
  let {clock,way}=b
  const hull=outline(b),move=pilot(o.track,o.at,o.speed,o.most,0,here)
  for(let t=0;t<AHEAD;t++){
    move(t)
    boatAt(b,t,clock,there)
    if(between(here,there,CRAFT,hull)<NARROW)return true
    way=stops?Math.max(.1,way-.16):Math.min(1,way+.2)
    clock+=way
  }
  return false
}
function meets(a,b){
  const one=pilot(a.track,a.at,a.speed,a.most,0,here),two=pilot(b.track,b.at,b.speed,b.most,0,there)
  for(let t=0;t<AHEAD;t++){
    one(t)
    two(t)
    if(between(here,there,CRAFT,CRAFT)<NARROW)return true
  }
  return false
}
// Metres within which boats matter at all, and tonnes from which a loose one
// makes a landing craft wait.
const SIGHT=260,HEAVY=30
const near=(o,b)=>(b.p.x-o.p.x)**2+(b.p.z-o.p.z)**2<SIGHT*SIGHT
// A boat waits if that helps, else the craft slows down. Of two craft it is
// the one of lower `rank`, so that never both of them wait.
export function giveWay(arena,o,rank){
  const {time}=arena
  let held=false
  for(const b of arena.boats){
    if(!b.afloat||b.moored||!near(o,b)||!blocks(o,b,false))continue
    if(!onCourse(b)){
      // Somebody's ship is in the way and may stay there.
      if(b.mass>HEAVY)held=true
    }else if(blocks(o,b,true))o.yields=time+.6
    else{
      b.scare=time+1.2
      b.rush=.1
    }
  }
  for(const b of arena.hulks)if(!b.under&&near(o,b)&&blocks(o,b,false))held=true
  if(held)o.yields=time+.6
  o.heldSince=held?o.heldSince||time:0
  for(const b of arena.landings)if(b.afloat&&rank(o)<rank(b)&&meets(o,b))b.yields=time+.6
}
