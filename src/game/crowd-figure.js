import {vec,UP,FORWARD} from './common.js'
import {CrowdRig} from './crowd-model.js'
import {displayWalk} from './crowd-motion.js'

// Everything the street crowd shows: which people are in view, at which level
// of detail and in which pose. The simulation in crowd.js never reads this.
const bands=[
  {full:8,medium:17,far:80},
  {full:15,medium:31,far:113},
  {full:24,medium:48,far:158}
]
const forward=vec(),right=vec(),up=vec(),shift=vec()
const still={alpha:1}
// A separate pool leaves the last displayed frame untouched.
const recorder=new CrowdRig()

// Copy the current limb positions into the start of a fall or a flinch.
export function recordPose(crowd,a,sample){
  recorder.begin()
  recorder.draw(a,0,displayWalk(a,still,crowd.dt,0,crowd.arena.craters),sample)
  return sample
}

export function drawCrowd(crowd,view){
  const {rig,occupants}=crowd
  rig.begin()
  crowd.jets.length=0
  const detail=Math.min(crowd.arena.detail??2,view.quality==='low'?0:view.quality==='medium'?1:2)
  const {full,medium,far}=bands[detail]
  const field=crowd.cutCount?crowd.arena.craters:null
  const vertical=Math.tan((view.fov||72)*Math.PI/360)
  const horizontal=vertical*(view.aspect||globalThis.innerWidth/globalThis.innerHeight||16/9)
  forward.copy(FORWARD).applyQuaternion(view.q)
  up.copy(UP).applyQuaternion(view.q)
  right.set(1,0,0).applyQuaternion(view.q)
  occupants.build(view,detail,crowd.time,forward,right,up,horizontal,vertical)
  for(const person of crowd.people){
    if(view.resetMotion&&person.motion)person.motion.span=0
    const d=shift.subVectors(person.p,view.eye).lengthSq()
    if(d>far*far)continue
    const depth=shift.dot(forward)
    if(!person.jet&&(depth< -1.7 || Math.abs(shift.dot(up))>depth*vertical+2.6 ||
      Math.abs(shift.dot(right))>depth*horizontal+2))continue
    if(d>144&&!person.jet&&occupants.sight.hidden(shift.x,shift.y+.87,shift.z,1.3,1.48,1.3))continue
    const lod=d<full*full?0:d<medium*medium?1:2
    rig.draw(person,lod,displayWalk(person,view,crowd.dt,lod,field))
    if(person.jet){
      rig.hose(person)
      crowd.jets.push(person)
    }
  }
  return crowd.parts
}
