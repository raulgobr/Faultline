import {part,ID,MAT as M} from './common.js'
import {FAR} from './far-shore.js'
import {berths,vesselParts} from './vessels.js'

// Harbour traffic. The place of a boat on its closed course follows from a
// clock. fleet-motion.js moves the boats, the vertex stage and the wake in the
// water shader read what it wrote.
//   x = cx + ax sin(p)   z = cz + az sin(turns p + lead)   p = rate t + start
// `half` holds half the length and half the beam of the hull.
//
// No boat passes under a bridge or over a dam, so these cut the water into six
// parts, and every boat stays in its own: south-west, south-west, north-east and
// south-east of the island.
export const courses=[
  {kind:'ferry',cx:-170,ax:195,cz:365,az:45,turns:2,lead:0,rate:.029,start:.4,half:[21,5.2]},
  {kind:'launch',cx:-349,ax:78,cz:195,az:105,turns:1,lead:Math.PI/2,rate:.062,start:2.1,half:[9,2.4]},
  {kind:'tug',cx:349,ax:78,cz:-285,az:130,turns:1,lead:Math.PI/2,rate:.030,start:4.4,half:[10,3.6]},
  {kind:'ferry',cx:355,ax:72,cz:185,az:150,turns:1,lead:-Math.PI/2,rate:.040,start:1.2,half:[21,5.2]}
]
// The same for the wide water outside: up the west channel behind Northbank, the
// bays in the north-east, and beyond the dams in the south-west and south-east.
export const outerCourses=[
  {kind:'ferry',cx:-349,ax:78,cz:-400,az:430,turns:1,lead:Math.PI/2,rate:.020,start:2.6,half:[21,5.2]},
  {kind:'launch',cx:560,ax:170,cz:-760,az:105,turns:1,lead:Math.PI/2,rate:.048,start:.9,half:[9,2.4]},
  {kind:'tug',cx:-560,ax:150,cz:672,az:86,turns:1,lead:Math.PI/2,rate:.030,start:5.2,half:[10,3.6]},
  {kind:'launch',cx:555,ax:160,cz:672,az:84,turns:1,lead:Math.PI/2,rate:.050,start:3.7,half:[9,2.4]}
]
// Writes x, z and the velocity in metres per second of one boat. Every boat
// carries a clock of its own: slow the clock and the boat falls behind on its
// course, but never leaves the fairway.
export function courseAt(c,clock,out,k=0){
  const p=c.rate*clock+c.start,q=c.turns*p+c.lead
  out[k]=c.cx+c.ax*Math.sin(p)
  out[k+1]=c.cz+c.az*Math.sin(q)
  out[k+2]=c.ax*c.rate*Math.cos(p)
  out[k+3]=c.az*c.rate*c.turns*Math.cos(q)
  return out
}
// Everything that floats and has a place of its own: what is under way on a
// course, then what lies at a berth, then the outer waters. The number of a boat
// is its place here.
export const vessels=[...courses,...berths,...outerCourses]
// The way of a new vessel along the quay to its berth, like courseAt(). It slows
// down evenly and slides sideways to the wall at the end. Returns whether it has
// arrived. out[4] and out[5] are the direction of the bow.
export function berthAt(b,clock,out,k=0){
  const along=k+(b.alongZ?1:0),across=k+(b.alongZ?0:1)
  const run=(b.alongZ?b.z:b.x)-b.from,offset=(b.alongZ?b.x:b.z)-b.lane
  const s=Math.min(1,clock/b.time),way=1-(1-s)**2
  const t=Math.min(1,Math.max(0,(way-.42)/.58)),slide=t*t*(3-2*t),turn=6*t*(1-t)/.58*offset
  const pace=2*(1-s)/b.time
  out[along]=b.from+run*way
  out[across]=b.lane+offset*slide
  out[along+2]=run*pace
  out[across+2]=turn*pace
  out[along+4]=run
  out[across+4]=turn
  return s===1
}
// The whole fleet while nothing has disturbed it.
export function boatsAt(time,out=new Float32Array(courses.length*4)){
  for(let i=0;i<courses.length;i++)courseAt(courses[i],time,out,i*4)
  return out
}

// Bow along +X, water line at y 0. `solid` parts stop shots. What is not part
// of the hull can be torn off, see boat-damage.js.
const SEA=-3.6,WHITE=0xe4e0d4
export const BOAT_CODE=1000
// Middle of the barge that the tug pulls.
export const BARGE=-37
export function craftParts(i){
  const out=[],c=vessels[i]
  if(!c.rate)return vesselParts(c)
  const add=(x,y,z,w,h,d,color,shape='box',style=FAR.BLANK)=>{
    const a=part(x,y,z,w,h,d,color,M.FAR,ID,shape,style+.5)
    a.solid=Math.min(w,h,d)>.9
    out.push(a)
    return a
  }
  const keel=(...a)=>{add(...a).hull=true}
  if(c.kind==='ferry'){
    const hull=i?0x7c3a26:0x1e3f3c
    keel(0,.9,0,42,3.4,10.4,hull,'drum');keel(0,2.5,0,42.4,.4,10.8,WHITE,'drum')
    add(0,4.0,0,31,2.8,9.2,WHITE,'box',FAR.CABIN);add(0,5.5,0,33,.25,9.8,0x9aa3a3)
    add(0,6.8,0,24,2.5,7.6,WHITE,'box',FAR.CABIN);add(0,8.15,0,26,.22,8.4,0x9aa3a3)
    for(const s of [-1,1]){
      add(s*9.5,9.35,0,3.6,2.3,4.6,WHITE,'box',FAR.CABIN)
      add(s*15.6,6.1,0,.12,1.0,8.6,0xc9cbc6);add(s*4,8.7,3.2,3.4,.8,1.1,0xd97a35)
      add(0,6.05,s*4.75,32,.9,.1,0xc9cbc6)
    }
    add(0,10,0,2.4,3.6,2,hull,'drum');add(0,11.95,0,2.5,.5,2.1,0x23282a,'drum')
    add(9.5,12.6,0,.14,4.4,.14,WHITE)
  }else if(c.kind==='launch'){
    keel(0,.35,0,18,1.8,4.7,0x2c5f77,'drum');keel(0,1.3,0,18.2,.25,4.9,WHITE,'drum')
    add(-1,2.3,0,10.4,1.9,3.9,WHITE,'box',FAR.CABIN);add(-1,3.35,0,11.2,.18,4.3,0x2c5f77)
    add(2.2,4.2,0,2.6,1.6,2.5,WHITE,'box',FAR.CABIN);add(2.2,6.0,0,.1,2.2,.1,WHITE)
  }else{
    keel(0,.8,0,20,2.9,7.1,0x23282b,'drum');keel(0,2.1,0,20.3,.5,7.4,0x3a3633,'drum')
    add(2.4,3.6,0,8.6,2.5,4.6,0xb9512c,'box',FAR.CABIN);add(3.4,6.0,0,3.9,2.3,3.7,WHITE,'box',FAR.CABIN)
    add(-1.2,5.9,0,1.5,3.2,1.5,0x23282b,'drum');add(3.2,9.2,0,.16,4.2,.16,WHITE);add(-6,3,0,1.6,1.4,2.2,0x5b5f5e)
    // A stone barge on a short line.
    keel(BARGE,.9,0,38,2.8,10.4,0x4a3a31);keel(BARGE,2.9,0,33,1.8,8.2,0x81776a,'cabin');add(-14.6,2.3,0,9,.09,.09,0x22262a)
  }
  return out
}
// All boats on their moorings for the graphics card, which carries them to
// their places. The alpha channel names the course.
export function boatParts(){
  return vessels.flatMap((_,i)=>craftParts(i).map(a=>{
    a.p.y+=SEA
    a.canyon=-BOAT_CODE-i
    return a
  }))
}
