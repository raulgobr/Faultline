import {ferryParts} from './ferry-model.js'
import {launchParts} from './launch-model.js'
import {dressed} from './ship-look.js'
import {tugParts} from './tug-model.js'
import {berths,vesselParts} from './vessels.js'

// Harbour traffic. The place of a boat on its closed course follows from a
// clock. fleet-motion.js moves the boats, the vertex stage and the wake in the
// water shader read what it wrote.
//   x = cx + ax sin(p)   z = cz + az sin(turns p + lead)   p = rate t + start
// `half` holds half the length and half the beam of the hull.
//
// No boat passes under a bridge or over a dam, so these cut the water into parts,
// and every boat stays in its own: south-west, south-west, north-east and
// south-east of the island.
export const courses=[
  {kind:'ferry',cx:-170,ax:195,cz:365,az:45,turns:2,lead:0,rate:.029,start:.4,half:[21,5.2]},
  {kind:'launch',cx:-349,ax:78,cz:195,az:105,turns:1,lead:Math.PI/2,rate:.062,start:2.1,half:[9,2.4]},
  {kind:'tug',cx:349,ax:78,cz:-285,az:130,turns:1,lead:Math.PI/2,rate:.030,start:4.4,half:[10,3.6]},
  {kind:'ferry',cx:355,ax:72,cz:185,az:150,turns:1,lead:-Math.PI/2,rate:.040,start:1.2,half:[21,5.2]}
]
// The same for the water outside: up the west channel as far as the hills of the
// north, the strait behind Northbank, the sound south of Meridian between the new
// town and the airport, and the channel in front of it between the tunnel and the
// southern causeway.
export const outerCourses=[
  {kind:'ferry',cx:-349,ax:70,cz:-265,az:280,turns:1,lead:Math.PI/2,rate:.020,start:2.6,half:[21,5.2]},
  {kind:'launch',cx:332,ax:58,cz:-688,az:112,turns:1,lead:Math.PI/2,rate:.048,start:.9,half:[9,2.4]},
  {kind:'tug',cx:1060,ax:170,cz:420,az:62,turns:1,lead:Math.PI/2,rate:.026,start:5.2,half:[10,3.6]},
  {kind:'launch',cx:869,ax:32,cz:62,az:70,turns:1,lead:Math.PI/2,rate:.050,start:3.7,half:[9,2.4]}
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

const SEA=-3.6
export const BOAT_CODE=1000
// Bow along +X, water line at y 0. Each kind has a file of its own.
export function craftParts(i){
  const c=vessels[i]
  if(!c.rate)return vesselParts(c)
  // The first of them is green, the others are red.
  if(c.kind==='ferry')return ferryParts(i?0x7c3a26:0x1e3f3c,Math.min(2,i>>1))
  return c.kind==='launch'?launchParts():tugParts()
}
// All boats on their moorings for the graphics card, which carries them to
// their places. The alpha channel names the course.
export function boatParts(){
  return vessels.flatMap((_,i)=>dressed(craftParts(i)).flatMap(piece=>piece.parts).map(a=>({...a,p:a.p.clone().setY(a.p.y+SEA),canyon:-BOAT_CODE-i})))
}
