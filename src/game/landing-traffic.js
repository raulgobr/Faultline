import {clamp} from './common.js'
import {courseAt} from './boats.js'
import {along} from './landing-course.js'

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

const onCourse=b=>b.course?.rate&&!b.free
// Where a boat is `ahead` seconds from now, `clock` on its own course.
function boatAt(b,ahead,clock,out){
  if(!onCourse(b)){
    const still=b.moored?0:ahead
    out.x=b.p.x+b.v.x*still
    out.z=b.p.z+b.v.z*still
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
    const start=Math.max(0,o.castsOff-arena.time)
    add(CRAFT,PLANNED,t=>along(o.track,o.at+Math.max(0,t-start)*o.most,there))
  }
  for(const b of arena.boats)if(b.afloat)add(outline(b),b.moored?ALONGSIDE:PLANNED,t=>boatAt(b,t,b.clock+t*b.way,there))
  return out
}
// Would a craft that casts off in `delay` seconds and runs at this pace meet
// any of them? It moves along its course with the bow or the stern first.
export function clashes(course,others,pace,delay=0){
  if(others.length)for(let t=0;t<HORIZON;t++){
    along(course,Math.max(0,t-delay)*pace,here)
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
  const hull=outline(b)
  for(let t=0;t<AHEAD;t++){
    along(o.track,o.at+t*o.most,here)
    boatAt(b,t,clock,there)
    if(between(here,there,CRAFT,hull)<NARROW)return true
    way=stops?Math.max(.1,way-.16):Math.min(1,way+.2)
    clock+=way
  }
  return false
}
function meets(a,b){
  for(let t=0;t<AHEAD;t++){
    along(a.track,a.at+t*a.most,here)
    along(b.track,b.at+t*b.most,there)
    if(between(here,there,CRAFT,CRAFT)<NARROW)return true
  }
  return false
}
// Metres within which boats matter at all, and tonnes from which a loose one
// makes a landing craft wait.
const SIGHT=260,HEAVY=30
// A boat waits if that helps, else the craft slows down. Of two craft it is
// the one of lower `rank`, so that never both of them wait.
export function giveWay(arena,o,rank){
  const {time}=arena
  let held=false
  for(const b of arena.boats){
    if(!b.afloat||b.moored||(b.p.x-o.p.x)**2+(b.p.z-o.p.z)**2>SIGHT*SIGHT||!blocks(o,b,false))continue
    if(!onCourse(b)){
      // Somebody's ship is in the way and may stay there.
      if(b.mass>HEAVY)held=true
    }else if(blocks(o,b,true))o.yields=time+.6
    else{
      b.scare=time+1.2
      b.rush=.1
    }
  }
  if(held)o.yields=time+.6
  o.heldSince=held?o.heldSince||time:0
  for(const b of arena.landings)if(b.afloat&&rank(o)<rank(b)&&meets(o,b))b.yields=time+.6
}
