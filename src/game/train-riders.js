import {vec,clamp,seeded,UP} from './common.js'
import {halfExtent} from './physics.js'
import {pavement} from './crowd-routing.js'
import {CENTRAL,landAt} from './world.js'
import {resolveContact} from './outcomes.js'
import {blame} from './score.js'

// The people in a car. While it runs they are figures behind windows and a
// number. A derailment costs some of them their lives. The others climb out
// once the car lies still, and join the crowd: most run, some need a medic.
const HURTS=4.4          // metres a second, the hardest jolt that everybody survives
const DOORS=[0,-4.75,4.75]
const SLOW=.7
const WOUNDED=.26,HELPLESS=.1   // shares of those who climb out

export function shake(line,car,hard,p){
  if(hard<HURTS||!(car.aboard>0))return
  const {arena}=line,{score}=arena
  let lost=Math.min(car.aboard,Math.floor(car.aboard*clamp((hard-HURTS)*.028,0,.34)+arena.random()*.9))
  if(!lost||score?.ended)return
  car.aboard-=lost
  car.lost+=lost
  blame(arena,car.unpaid,()=>{
    arena.emit('casualty',p.clone(),1)
    for(;lost>0;lost--)score?.casualty({occupation:'civilian',dead:true,cause:'derailment'})
  })
}

const across=vec(),along=vec(),from=vec(),away=vec()
const still=car=>{
  if(car.resting||car.body.isSleeping())return true
  const v=car.body.linvel(),w=car.body.angvel()
  return v.x*v.x+v.y*v.y+v.z*v.z<SLOW*SLOW&&w.x*w.x+w.y*w.y+w.z*w.z<.09
}
// A free place on the street beside a door. The car can lie on its side.
function wayOut(arena,car,n){
  along.set(0,0,1).applyQuaternion(car.q).setY(0).normalize()
  across.set(along.z,0,-along.x).multiplyScalar(n%2?1:-1)
  const half=halfExtent(car.s,car.q,across)
  from.copy(car.p).addScaledVector(along,DOORS[(n>>1)%3])
  const spot=from.clone().addScaledVector(across,half+.8)
  if(landAt(spot.x,spot.z,2)!==CENTRAL)return null
  spot.y=pavement(spot.x,spot.z,arena.craters)
  if(Math.abs(car.p.y-halfExtent(car.s,car.q,UP)-spot.y)>1.5||arena.crowd.exitBlocked(spot,.5,car))return null
  from.y=spot.y+1.1
  return arena.physics.ray(from,across,half+.8,car,true)?null:spot
}
export function leave(line,car){
  const {arena}=line,{crowd,time}=arena
  if(!(car.aboard>0)||time<(car.nextExit??=time+1.6)||arena.score?.ended)return
  car.nextExit=time+.42
  if(!crowd?.exitBlocked||car===arena.held||!still(car))return
  if(crowd.people.length+crowd.queue.length>=crowd.evacuationLimit)return
  const n=car.exits=(car.exits??-1)+1,spot=wayOut(arena,car,n)
  if(!spot)return
  car.aboard--
  const person=crowd.add(spot,'civilian',null,seeded(91031+car.train.index*977+car.index*131+n))
  person.face.copy(across)
  person.transient=crowd.time+42
  person.evacuating={x:car.p.x,z:car.p.z,w:2*halfExtent(car.s,car.q,SIDE),d:2*halfExtent(car.s,car.q,FRONT)}
  // Every fourth of them needs a medic, and some of those cannot walk.
  const luck=arena.random()
  if(luck<WOUNDED)blame(arena,car.unpaid,()=>
    resolveContact(crowd,{person,p:vec(spot.x,spot.y+.6,spot.z),bodyPart:'leg',swept:luck<HELPLESS},away.copy(across),2.4,'debris'))
  else crowd.alarm(person,car.p)
}
const SIDE=vec(1),FRONT=vec(0,0,1)
