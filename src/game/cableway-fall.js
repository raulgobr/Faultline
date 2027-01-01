import {vec,UP,clamp,seeded} from './common.js'
import {blame} from './score.js'
import {wreckPieces,wreckParts} from './cableway-models.js'

// What becomes of a cabin that has come off its rope. It is a heavy body that tumbles
// down the slope: at the first hard blow it is dented and loses its windows, at the
// second one it comes apart. Who sat in it is hurt or worse, and the others climb out
// once it lies still.
const HARD=6,SMASH=13               // metres a second that it loses at once
const STILL=.7,LONGEST=26
const speed=vec()

export function crash(line,cabin,dt){
  const {arena}=line,o=cabin.wreck
  if(!o?.body){cabin.state='wreck';return}
  const v=o.body.linvel(),jolt=Math.hypot(v.x-cabin.before.x,v.y-cabin.before.y,v.z-cabin.before.z)
  cabin.before.copy(v)
  cabin.velocity.copy(v)
  cabin.fallen=(cabin.fallen??0)+dt
  if(jolt>HARD&&cabin.fallen>.12)strike(line,cabin,jolt)
  if(cabin.state==='fall'&&cabin.fallen>1.5&&(speed.copy(v).lengthSq()<STILL*STILL||cabin.fallen>LONGEST)){
    cabin.state='wreck'
    cabin.lain=arena.time
  }
}
function strike(line,cabin,jolt){
  const {arena}=line,o=cabin.wreck,p=o.p.clone()
  cabin.blows=(cabin.blows??0)+1
  arena.emit('crumple',p.clone(),clamp(jolt*.42,2,8),UP,o)
  arena.emit('impact',p.clone(),clamp(jolt*.4,2,8),UP)
  arena.emit('dust',p.clone(),clamp(jolt*.5,3,9),UP)
  if(cabin.blows===1){
    arena.emit('shatter',p.clone(),4,UP,{glazing:.9})
    o.parts=wreckParts(cabin.side)
  }
  hurtRiders(line,cabin,jolt)
  if(line.ride.cabin===cabin)line.ride.thrown(jolt)
  if(jolt>SMASH&&cabin.blows>1||cabin.blows>5)comeApart(line,cabin)
}
function comeApart(line,cabin){
  const {arena}=line,o=cabin.wreck,v=vec().copy(o.body.linvel()),w=vec().copy(o.body.angvel())
  cabin.state='wreck'
  cabin.lain=arena.time
  for(const {at,s,mass,parts,hulls} of wreckPieces(cabin.side)){
    const p=at.clone().applyQuaternion(o.q),piece={kind:'rubble',ride:true,rubble:true,active:true,p:p.clone().add(o.p),q:o.q.clone(),s,mass,parts,hulls}
    // What they hit is paid to whoever brought the cabin down.
    blame(arena,!!o.unpaid,()=>arena.addRubble(piece,vec().crossVectors(w,p).add(v).add(arena.scatter(2.4)),false))
    piece.body.setAngvel(w.clone().multiplyScalar(.7).add(arena.scatter(1.4)),true)
  }
  arena.emit('steelBreak',o.p.clone(),6,UP,o)
  cabin.last=o.p.clone()
  arena.remove(o)
  cabin.wreck={p:cabin.last,q:o.q.clone(),body:null}
}
function hurtRiders(line,cabin,jolt){
  const {arena}=line,{score}=arena
  let lost=Math.min(cabin.aboard,Math.floor(cabin.aboard*clamp((jolt-5)*.045,0,.6)+arena.random()*.8))
  if(!(lost>0)||score?.ended)return
  cabin.aboard-=lost
  blame(arena,!!cabin.wreck.unpaid,()=>{
    arena.emit('casualty',cabin.wreck.p.clone(),1)
    for(;lost>0;lost--)score?.casualty?.({occupation:'civilian',dead:true,cause:'fall'})
  })
}
// The others climb out beside it, one after the other, and run.
export function settle(line,cabin){
  const {arena}=line,{crowd}=arena,p=cabin.wreck?.p
  if(!(cabin.aboard>0)||!p||!crowd?.add||arena.time<(cabin.lain??0)+1.4||arena.score?.ended)return
  cabin.lain=arena.time-.9
  cabin.aboard--
  const a=arena.random()*Math.PI*2,spot=vec(p.x+Math.cos(a)*2.6,0,p.z+Math.sin(a)*2.6)
  spot.y=arena.streetHeight(spot)
  if(Math.abs(spot.y-p.y)>5||!crowd.people||crowd.people.length>=(crowd.evacuationLimit??200))return
  const person=crowd.add(spot,'civilian',null,seeded(7001+cabin.aboard*31+Math.round(p.x)))
  if(!person)return
  person.transient=(crowd.time??0)+42
  crowd.alarm?.(person,p)
}
