import {ID,clamp,quat,vec} from './common.js'
import {gravity} from './physics.js'
import {GUN,MUZZLE} from './vessels.js'

// The deck gun of the cutter. While somebody mans it, its housing and its barrel
// are two objects of their own that ride on the deck, see eachAfloat(). The
// barrel follows the crosshair, and a shot only leaves when it points there.
export const DECK_SPEED=371
const RELOAD=.17,LIFE=1.6
const SLEW=1.9,RISE=1.4   // radians per second
const LOW=-.2,HIGH=.95,ARC=2.45
const ALIGNED=.012,SPREAD=.0022
const HEFT=2              // rounds of the 50 mm that one of its shells is worth
const zAxis=vec(0,0,1),yAxis=vec(0,1,0)
const pivot=vec(),aim=vec(),local=vec(),barrel=vec(),wanted=vec(),muzzle=vec(),inverse=quat(),swing=quat(),lift=quat()

const fitting=(boat,parts)=>({kind:'fitting',parts:parts.map(a=>({...a,p:a.p.clone().sub(GUN)})),
  p:vec(),q:quat(),v:boat.v,s:vec(5,2,2),radius:6,loose:true})
// Takes the gun out of the model of the boat.
export function manGun(boat){
  const parts=boat.parts.filter(a=>a.gun)
  if(!parts.length)return null
  boat.parts=boat.parts.filter(a=>!a.gun)
  boat.fittings=[fitting(boat,parts.filter(a=>!a.box)),fitting(boat,parts.filter(a=>a.box))]
  boat.stow=()=>stow(boat,gun)
  // The belt never runs out, so the gauge on screen (`ready`) stays full.
  const gun={yaw:0,pitch:0,wait:.3,kick:0,ready:1,off:0,limited:false}
  carry(boat,gun)
  return gun
}
// Puts it back the way it points now.
function stow(boat,gun){
  if(!boat.fittings)return
  turrets(gun)
  boat.fittings.forEach(({parts},i)=>{
    const q=i?lift:swing
    boat.parts=boat.parts.concat(parts.map(a=>({...a,p:a.p.clone().applyQuaternion(q).add(GUN),q:q.clone().multiply(a.q??ID)})))
  })
  boat.fittings=boat.stow=null
}
function turrets({yaw,pitch}){
  swing.setFromAxisAngle(yAxis,yaw)
  lift.copy(swing).multiply(inverse.setFromAxisAngle(zAxis,pitch))
}
function carry(boat,gun){
  turrets(gun)
  const [house,tube]=boat.fittings
  pivot.copy(GUN).applyQuaternion(boat.q).add(boat.p)
  house.p.copy(pivot)
  house.q.copy(boat.q).multiply(swing)
  tube.q.copy(boat.q).multiply(lift)
  barrel.set(1,0,0).applyQuaternion(tube.q)
  tube.p.copy(pivot).addScaledVector(barrel,-.3*gun.kick)
}
const toward=(from,to,most)=>from+clamp(to-from,-most,most)

export function workDeckGun(arena,player,craft,controls,dt){
  const boat=craft.obj,{gun}=craft
  if(!boat.fittings)return
  gun.wait=Math.max(0,gun.wait-dt)
  gun.kick=Math.max(0,gun.kick-dt*7)
  pivot.copy(GUN).applyQuaternion(boat.q).add(boat.p)
  wanted.subVectors(craft.aim.p,pivot)
  // The shell falls on its way and takes the speed of the ship along. Allow for both.
  const flight=wanted.length()/DECK_SPEED
  wanted.addScaledVector(boat.v,-flight)
  wanted.y+=.5*gravity*flight*flight
  wanted.normalize()
  local.copy(wanted).applyQuaternion(inverse.copy(boat.q).invert())
  const yaw=Math.atan2(-local.z,local.x),pitch=Math.asin(clamp(local.y,-1,1))
  const goal=clamp(yaw,-ARC,ARC),rise=clamp(pitch,LOW,HIGH)
  gun.limited=goal!==yaw||rise!==pitch
  gun.yaw=toward(gun.yaw,goal,SLEW*dt)
  gun.pitch=toward(gun.pitch,rise,RISE*dt)
  carry(boat,gun)
  gun.off=Math.acos(clamp(barrel.dot(wanted),-1,1))
  if(controls.fire&&!gun.wait&&(gun.off<ALIGNED||gun.limited&&gun.off<.9))fire(arena,player,boat,gun)
}
function fire(arena,player,boat,gun){
  gun.wait=RELOAD
  gun.kick=1
  const dir=(gun.limited?barrel:wanted).clone().add(arena.scatter(SPREAD)).normalize()
  // Nothing stands between the breech and the muzzle and stays unharmed.
  const block=arena.physics.ray(pivot,dir,MUZZLE,boat,true)
  muzzle.copy(pivot).addScaledVector(dir,block?Math.max(0,block.dist-.05):MUZZLE)
  arena.projectiles.push({kind:'auto',p:muzzle.clone(),v:aim.copy(dir).multiplyScalar(DECK_SPEED).add(boat.v).clone(),life:LIFE,mounted:true,heft:HEFT})
  arena.emit('rifle',muzzle.clone(),3,dir,boat)
  arena.response?.event('shoot',player.eye,1)
}
