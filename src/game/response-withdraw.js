// Units that leave the scene: aircraft fly off, vehicles drive back out of the
// city or stay parked until nobody would miss them.
import {vec,FORWARD} from './common.js'
import {updateUnit} from './fleet.js'
import {homeward,givenUp,driveUnit} from './dispatch.js'
import {inView} from './spawn-sight.js'

// Aircraft are gone beyond this range.
const HORIZON=650
// So many times a crew that cannot get out of the city tries another way.
const ATTEMPTS=3
const parkedLimit=8
const spare=vec()

// Fly on past the player, or straight away from them, and climb.
export function depart(response,u){
  const away=spare.subVectors(u.p,response.player.eye).setY(0)
  if(away.lengthSq()<1)away.set(u.v.x,0,u.v.z+.01)
  u.leaving=away.setLength(HORIZON*1.5).add(u.p).clone().setY(u.p.y+14)
  u.fired=0
}

// Returns true once the aircraft is out of the picture.
export function flyHome(response,u,dt,t){
  response.fly(u,dt)
  u.viewDistance=u.p.distanceTo(response.player.eye)
  updateUnit(u,dt,t,FORWARD)
  u.body.setNextKinematicTranslation(u.p)
  u.body.setNextKinematicRotation(u.q)
  if(t<u.reviewAt)return false
  u.reviewAt=t+.5
  return u.viewDistance>HORIZON||u.viewDistance>60&&!inView(response.arena,u.p,u.p.y,u)
}

// Back over the bridge. True at its far end, or when nobody can see it.
export function driveHome(response,u,dt,t){
  if(u.recalled&&!(u.route?.travel<u.route?.ramp)){
    // On a difficulty change the original route can still be bringing this
    // vehicle off a deck. Keep rolling until it can safely turn or park.
    const {arena}=response
    u.recalled=false
    if(arena.crowd?.deployed?.has(u)||arena.crowd?.disembarking?.has(u)||!homeward(arena,u))u.route=null
  }
  driveUnit(response.arena,u,dt)
  if(u.route&&givenUp(u.route)){
    u.attempts=(u.attempts||0)+1
    // Then it stays where it is, as an empty vehicle.
    if(u.attempts>ATTEMPTS||!homeward(response.arena,u,true))u.route=null
  }
  u.viewDistance=u.p.distanceTo(response.player.eye)
  updateUnit(u,dt,t,FORWARD)
  if(!u.route){
    response.standDown(u,t)
    response.units.splice(response.units.indexOf(u),1)
    return false
  }
  u.body.setNextKinematicTranslation(u.p)
  u.body.setNextKinematicRotation(u.q)
  return !u.recalled&&u.route.travel>=u.route.lead
}

// The one that nobody would miss: out of the picture, then far away.
export function idlest(response,eye){
  let best=0,rank=-1
  response.parked.forEach((u,i)=>{
    const score=u.p.distanceTo(eye)+(inView(response.arena,u.p,u.p.y+.6,u)?0:1e4)
    if(score>rank){rank=score;best=i}
  })
  return best
}

export function standDown(response,u,t){
  const eye=response.player.eye
  if(u.p.distanceToSquared(eye)>155*155&&!inView(response.arena,u.p,u.p.y+.6,u)){
    response.arena.remove(u)
    return
  }
  // Keep the chassis in the world and traffic grid, outside the active
  // wave, map markers, sirens and targeting. Debris or a new crater
  // under the wheels can still displace the parked vehicle.
  u.offDuty=u.dislodged=true
  u.route=u.crew=null
  u.fired=u.settle=u.settleAt=0
  if(response.arena.physics.awaken){
    response.arena.activate(u)
    if(!u.stopped)u.body.setLinearDamping(1.7)
  }
  updateUnit(u,0,t,FORWARD)
  u.reviewAt=t+.8
  response.parked.push(u)
  if(response.parked.length>parkedLimit){
    const [spareUnit]=response.parked.splice(response.idlest(eye),1)
    response.arena.remove(spareUnit)
  }
}

export function reviewParked(response,t){
  const {eye,dir}=response.player
  for(let i=response.parked.length-1;i>=0;i--){
    const u=response.parked[i]
    if(u.hp>0&&u.body){
      if(t<u.reviewAt)continue
      u.reviewAt=t+.5
      const delta=spare.subVectors(u.p,eye)
      const d2=delta.lengthSq()
      if(d2<155*155&&(!dir||delta.dot(dir)>-12)||inView(response.arena,u.p,u.p.y+.6,u)){
        u.parts=d2<65*65?u.full:u.distant
        continue
      }
      response.arena.remove(u)
    }
    // Destroyed vehicles have already transferred to the wreck pool.
    response.parked.splice(i,1)
  }
}
