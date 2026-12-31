import {clamp,vec} from './common.js'

// How dangerous each enemy is to the player at this moment. X works down this
// order, see Targets.focus().

// Metres from which they open fire, see Response.canEngage().
export const FIRES_FROM={patrol:42,fighter:760,helicopter:198,apc:125,tank:154,truck:135,boss:430}
const RANGE={...FIRES_FROM,officer:FIRES_FROM.patrol,troop:FIRES_FROM.truck}
// The order follows what one of them costs a player in clear sight, see the table in
// SESSION_NOTES.md. A carrier counts with its three soldiers, who run when it is
// destroyed. A loaded truck is eight rifles that have not come out yet.
const POWER={missile:10,boss:9,fighter:7,apc:6,tank:5,helicopter:4,truck:3.5,troop:3,officer:2,patrol:1}
// One shell does as much to a vehicle as seventeen light rounds, see shotAt() in pilot.js.
const TO_VEHICLES={...POWER,tank:POWER.apc,apc:POWER.tank}
// A jet passing in the distance can wait. A missile closing on the player
// already matters when the warning sounds, even from across the harbour.
const IN_REACH={fighter:430},PAST=1.15
// Everybody from here on can hurt the player, now or in a moment. The others are
// only worth a shot while nobody else is in sight.
export const THREAT=.6
const DISTANT=.5,HARMLESS=.4
const FIRING=2            // seconds after a shot
const HURT=14             // metres from the blast, see explode() in missiles.js
const relative=vec()

// Once its people are out, a truck or a police car is only a parked vehicle.
const deserted=(kind,{squad,crew})=>kind==='truck'?!!squad&&!squad.aboard:kind==='patrol'&&crew?.length>1

// `driving`: the player sits in a vehicle.
export function dangerOf(kind,obj,dist,driving=false){
  // An aircraft that comes down is beaten already.
  if(obj.failing)return 0
  if(deserted(kind,obj)||kind==='fighter'&&obj.stores===0)return HARMLESS
  if(dist>(IN_REACH[kind]??Infinity))return DISTANT
  // Beyond the range of its weapons it still has to come closer.
  const far=dist/(RANGE[kind]??Infinity),power=(driving?TO_VEHICLES:POWER)[kind]
  return far>1?Math.max(THREAT,power/(far*far)):power
}
export const flownPast=(kind,dist)=>dist>(IN_REACH[kind]??Infinity)*PAST

// Missiles are ordered by seconds to reach the player, with no preference for
// the direction of the camera. A rocket diverted by flares or fired blind by
// Goliath can still hit if its present path passes close enough.
export function incoming({obj,delta,dist},velocity){
  if(!obj.v?.lengthSq())return obj.blind?Infinity:dist/250
  relative.copy(obj.v)
  if(velocity)relative.sub(velocity)
  const closing=-relative.dot(delta)/dist
  if(closing<=0)return Infinity
  if(obj.blind||obj.homing===false){
    const closest=closing*dist/relative.lengthSq()
    if(relative.multiplyScalar(closest).add(delta).lengthSq()>HURT*HURT)return Infinity
  }
  return dist/closing
}

// The order among equals, as a distance: the closest first, and rather in front
// of the player than behind, somebody who fires, somebody who is nearly finished.
export function nearness({obj,dist,cos},time){
  const health=obj.maxHp?clamp(obj.hp/obj.maxHp,0,1):1
  return dist*(1.5-.5*cos)*(.5+.5*health)*(time-(obj.lastShot??-Infinity)<FIRING?.6:1)
}
