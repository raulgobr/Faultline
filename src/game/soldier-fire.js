import {vec,clamp} from './common.js'
import {clearView} from './soldier-boxes.js'
import {nozzle} from './soldier-pose.js'

// The assault rifle: short bursts at whatever is in sight, a kick with every
// round, a new magazine behind cover. response.launch() flies the rounds.
const SPEED=230,PACE=.088,MAGAZINE=30,RELOAD=2.7
// How many of the whole army shoot at the same time.
export const VOLLEY=6
// The rifle comes up to the shoulder in this time, and only then he fires.
const RAISE=.32
const muzzle=vec(),line=vec(),wanted=vec()

const slew=(a,rate,dt)=>a.aim.lerp(wanted,1-Math.exp(-dt*rate)).normalize()
// Somebody who runs or has his hands full carries the rifle across the chest.
// Otherwise it points at the ground ahead, ready to come up.
export function carry(a,s,x,z,dt,pitch=null){
  s.burst=0
  if(pitch===null)a.aiming=false
  else raise(a,s)
  const d=Math.sqrt(x*x+z*z)
  if(d>.05)wanted.set(x/d,pitch??0,z/d).normalize()
  else wanted.set(a.face.x,pitch??0,a.face.z).normalize()
  slew(a,9,dt)
}
function raise(a,s){
  if(a.aiming)return
  a.aiming=true
  s.raisedAt=s.now
}
export function reload(a,s,time){
  if(s.reloadUntil||s.magazine>=MAGAZINE*.4)return
  s.reloadUntil=time+RELOAD
  s.burst=0
}
export function refill(s,time){
  if(!s.reloadUntil||time<s.reloadUntil)return
  s.reloadUntil=0
  s.magazine=MAGAZINE
}

// The first ray of a burst: from the muzzle itself, past every edge. Nobody
// fires with a comrade or a passer-by in front of the barrel.
function clearShot(army,a,eye,d){
  const {crowd}=army
  if(army.rays<=0)return false
  army.rays--
  if(!clearView(crowd,muzzle.x,muzzle.y,muzzle.z,eye))return false
  const other=crowd.personRay(muzzle,a.aim,Math.min(d,16))
  return !other||other.person===a
}

// Aim, and fire when it is worth it. Returns true while a burst is running.
export function engage(army,a,s,eye,dt){
  const {crowd}=army,{response}=crowd.arena,{time}=crowd,{player}=response
  raise(a,s)
  nozzle(a)
  const d=line.subVectors(eye,a.nozzle).length()
  // They lead a moving target by half of what it would take.
  if(player.velocity)line.addScaledVector(player.velocity,.5*d/SPEED)
  line.y-=.3
  wanted.copy(line).normalize()
  slew(a,11,dt)
  s.recoil=Math.max(0,s.recoil-dt*.11)
  if(d<1.5||s.reloadUntil||time<s.nextRound||time<s.burstAt||time-s.raisedAt<RAISE||!response.canEngage(a.role,a.nozzle))return s.burst>0
  muzzle.copy(a.nozzle).addScaledVector(a.aim,.45)
  if(s.burst<=0){
    if(!s.sees||s.magazine<=0||a.aim.dot(wanted)<.9988)return false
    if(!clearShot(army,a,eye,d)){s.burstAt=time+.3;return false}
    s.burst=Math.min(s.magazine,3+Math.floor(crowd.rng()*3))
    s.rounds=0
  }
  shoot(army,a,s,d)
  return s.burst>0
}
function shoot(army,a,s,d){
  const {crowd}=army,{response}=crowd.arena,{time,rng}=crowd,v=response.player.velocity
  const pace=v?Math.sqrt(v.x*v.x+v.y*v.y+v.z*v.z):0
  const spread=.019+.0055*s.rounds+.00016*d+Math.min(.03,pace*.0011)+(a.speed>1?.02:0)-.004*a.crouch-.006*a.prone
  // The barrel climbs a little with every round.
  line.copy(a.aim)
  line.y+=s.recoil
  if(!response.launch(a.unit,muzzle,line.normalize(),SPEED,spread,false,a,s.magazine)){
    s.burst=0
    s.burstAt=time+.4
    return
  }
  s.rounds++
  s.magazine--
  s.recoil=clamp(s.recoil+.011,0,.045)
  s.nextRound=time+PACE
  if(--s.burst>0)return
  s.bursts++
  s.burstAt=time+.5+rng()*.75
}
