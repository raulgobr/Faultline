import {vec} from './common.js'

// Metres around a gravity well within which people lose their footing.
const REACH=22
const wish=vec(),swirl=vec()

// A gravity well whirls people around with the loose cars. Whoever it has not
// drawn in by the end drops back to the street.
export function liftPeople(crowd,p,tightening,dt){
  const grip=1-Math.exp(-7*dt)
  crowd.nearby(p,REACH,a=>{
    if(a.indoor||a.impactBody)return
    const distance=wish.subVectors(p,a.p).length()
    if(distance>REACH||distance<.01)return
    wish.multiplyScalar(1/distance)
    swirl.set(-wish.z,0,wish.x)
    wish.multiplyScalar(Math.min(19,Math.max(-16,(distance-4.1*tightening)*4)))
    wish.addScaledVector(swirl,14*tightening).y+=3
    // The centre often sits on the ground or in a crater. Up comes first.
    if(a.p.y<p.y+4)wish.y=Math.max(wish.y,3.4)
    if(!(a.panic>0))crowd.alarm(a,p)
    a.airborne=true
    a.due=0
    a.v.lerp(wish,grip)
  })
}
