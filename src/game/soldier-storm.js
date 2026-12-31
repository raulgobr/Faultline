import {vec} from './common.js'
import {flat,stuck,afresh} from './soldier-march.js'
import {doorToward,groundFloor,roomAt,STREET,through,wayInside,within} from './soldier-rooms.js'

// The enemy is on the ground floor of a building. The men at its door go in
// after him, one pair after the other, look round behind every door, and come
// out again when he has left.
const WAIT=1.5,PAIRS=2.8,SECOND=.9   // seconds at the door: all, the second pair, the second man
const MOST=4                         // inside at a time
const LOOK=.45                       // a moment behind every door
const CLOSE=2.7                      // nobody goes closer to him than this
const FRONT=1.05

// He is ready at his post. True once he may go in.
export function mayEnter(army,a,s,time){
  const {inside}=army.crowd.arena,{tower}=s.squad
  if(inside.floor!==0||!within(tower,army.threat,1.2))return false
  let n=0
  for(const b of army.men)if(b.soldier?.inside)n++
  if(n>=MOST)return false
  s.until||=time+WAIT+(s.pair?PAIRS:0)+(s.index&1)*SECOND
  return time>=s.until
}
export function enter(a,s,time){
  s.inside=s.squad.tower
  s.until=time
  s.steps=0
  // First in front of the door, then through it.
  const {p,dir}=s.squad.door
  s.goal.set(p.x+dir.x*FRONT,a.p.y,p.z+dir.z*FRONT)
}
function out(a,s){
  s.inside=null
  s.steps=0
}

const spot=vec()
// Toward the place where he was seen last, but not right up to him.
function closeIn(crowd,floor,a,threat){
  const d=flat(a.p,threat)
  if(d<=CLOSE+.4)return false
  spot.set(threat.x+(a.p.x-threat.x)*CLOSE/d,a.p.y,threat.z+(a.p.z-threat.z)*CLOSE/d)
  return wayInside(crowd,floor,a,spot)
}
// He is not where they thought. On through any other door.
function comb(crowd,floor,a,s,here){
  const {doors}=floor,first=Math.floor(crowd.rng()*doors.length)
  let back=null
  for(let k=0;k<doors.length;k++){
    const d=doors[(first+k)%doors.length]
    if(d.to<0||d.from!==here&&d.to!==here)continue
    if(d===s.door){back=d;continue}
    if(through(crowd,floor,a,d,here)){s.door=d;return true}
  }
  return !!back&&through(crowd,floor,a,back,here)
}
const onDoorstep=({doors},p)=>doors.some(d=>Math.abs(d.p.x-p.x)<.75&&Math.abs(d.p.z-p.z)<.75)

// What next? Asked a few times a second as long as he is in the building.
export function storm(army,a,s,time,hurry){
  const {crowd,threat}=army,{inside}=crowd.arena,b=s.inside,floor=groundFloor(b)
  if(!b.rows.length){out(a,s);return}
  const wanted=!hurry&&inside?.tower===b&&inside.floor===0
  const here=within(b,a.p)?roomAt(floor,a.p):STREET
  // In sight: he stays where he is and fires. On his way through a door he
  // goes on first, or nobody could follow him.
  if(wanted&&s.sees&&here!==STREET&&!(s.steps&&onDoorstep(floor,a.p))){
    s.steps=0
    s.goal.copy(a.p)
    return
  }
  if(s.steps){
    const held=stuck(a,s)
    if(!held&&(s.step<s.steps-1||flat(a.p,s.goal)>.3))return
    s.steps=0
    afresh(s)
    if(!hurry)s.until=time+LOOK*(1+a.trait)
  }
  if(time<s.until)return
  if(here===STREET){
    const {p,dir}=s.squad.door
    if(!wanted){out(a,s);return}
    s.goal.set(p.x+dir.x*FRONT,a.p.y,p.z+dir.z*FRONT)
    if(flat(a.p,s.goal)<.4)through(crowd,floor,a,s.squad.door,STREET)
    return
  }
  const to=wanted?roomAt(floor,threat):STREET
  if(here===to){
    if(!closeIn(crowd,floor,a,threat)&&!comb(crowd,floor,a,s,here))s.until=time+1
    return
  }
  const door=doorToward(floor,here,to)
  if(!door||!through(crowd,floor,a,door,here))s.until=time+.6
  else s.door=door
}
