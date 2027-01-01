import {clamp,vec} from './common.js'
import {WATER,landNear,limitToLand} from './world.js'
import {canStand,clearAerial} from './navigation.js'
import {crafts,settle} from './fleet-motion.js'
import {advanceHull,helms} from './boat-handling.js'
import {holeIn,nearest,strikeBoat,suffer} from './boat-damage.js'
import {abandon,castOff,into,outOf} from './boat-crew.js'
import {DECK_SPEED,manGun,workDeckGun} from './deck-gun.js'
import {chase} from './pilot-tools.js'

// Boats and ships that the player steers, see pilot.js for what a handler has to
// do. How a hull answers is in boat-handling.js, what it runs into in
// boat-contact.js, and how it leaves its course in boat-crew.js.
const REACH=10            // metres from the hull or the wheelhouse within which E works
//   hp     about four times what the same boat takes in other hands
//   seat   eyes of whoever steers, in the space of the boat. Enemies aim here
//   horn   how big the ship sounds
//   camera see chase(): over the wheelhouse, and as far back as the hull is long
const boats={
  motorboat:{hp:240,seat:vec(-.6,1.85,.48),horn:1,camera:{height:2.3,back:11.5,lift:1.3,reach:5}},
  launch:{hp:460,seat:vec(3.7,4.7,0),horn:1.6,camera:{height:4.6,back:21,lift:2.2,reach:10}},
  tug:{hp:900,seat:vec(5.6,6.6,0),horn:3.4,camera:{height:7.4,back:27,lift:3,reach:11}},
  cutter:{hp:1300,seat:vec(4.1,6.1,0),horn:3,camera:{height:7,back:33,lift:3.4,reach:15}},
  ferry:{hp:1300,seat:vec(11.6,10,0),horn:5,camera:{height:12,back:47,lift:6,reach:22}},
  freighter:{hp:3200,seat:vec(-28.4,16,0),horn:8,camera:{height:19,back:82,lift:11,reach:44}}
}
const HONK=1.9            // seconds between two blasts of the horn
const TURN=1.1            // seconds in which the view comes round to the bow
const near=vec(),spot=vec(),side=vec()

const usable=boat=>!!boats[boat.craft]&&boat.afloat&&!!boat.body&&boat.hp>0
function search(arena,eye){
  let best=null
  for(const boat of arena.boats??[]){
    const reach=boat.radius+REACH
    if(!usable(boat)||Math.abs(boat.p.x-eye.x)>reach||Math.abs(boat.p.z-eye.z)>reach)continue
    const dist=nearest(boat,into(boat,eye),near)
    if(dist<(best?.dist??REACH))best={obj:boat,name:crafts[boat.craft].name,dist}
  }
  return best
}

function sound(arena,boat){
  const {helm}=boat
  if(helm.horn>arena.time)return
  helm.horn=arena.time+HONK
  arena.emit('horn',outOf(boat,boats[boat.craft].seat),boats[boat.craft].horn,null,boat)
}
// The view swings over the bow once, unless the player looks elsewhere.
function comeRound(player,craft,dt){
  if(craft.since>TURN)return
  craft.since+=dt
  if(craft.look!==undefined&&Math.abs(player.yaw-craft.look)>.004)craft.since=TURN+1
  else{
    const turn=craft.obj.yaw-Math.PI/2-player.yaw
    player.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*5)
    player.orient()
  }
  craft.look=player.yaw
}

// Ashore if the quay is close, else over the wheelhouse in the air. The water
// rescue in player.js keeps everybody dry.
function goAshore(arena,player,boat){
  const seat=boats[boat.craft].seat
  for(const x of [seat.x,0,boat.s.x*.35,-boat.s.x*.35]){
    outOf(boat,spot.set(x,0,0),spot)
    const quay=landNear(spot.x,spot.z,boat.s.z*.5+5)
    if(!quay)continue
    limitToLand(side.copy(spot),quay,1.5)
    if(Math.hypot(side.x-spot.x,side.z-spot.z)>boat.s.z*.5+5)continue
    const ground=arena.physics.ray(near.set(side.x,3,side.z),{x:0,y:-1,z:0},5,boat,false)
    side.y=(ground?.p.y??0)+1.735
    if(!canStand(arena,side))continue
    player.eye.copy(side)
    player.flying=false
    return player.grounded=true
  }
  outOf(boat,spot.set(seat.x,Math.max(seat.y+2.6,2.4),seat.z),spot)
  player.eye.copy(clearAerial(arena,spot)??spot)
  player.flying=true
  player.grounded=false
}

export const helm={
  find:search,
  enter(arena,player,boat){
    if(!usable(boat))return null
    castOff(arena,boat)
    const make=boats[boat.craft],gun=boat.craft==='cutter'?manGun(boat):null
    // The boat has only one strength, whoever takes it away.
    return {
      maxHp:make.hp,carry:1,armed:!!gun,muzzleSpeed:DECK_SPEED,gun,v:vec(),since:0,look:undefined,
      get hp(){return Math.max(0,boat.hp)*make.hp/boat.maxHp},
      set hp(points){boat.hp=points*boat.maxHp/make.hp}
    }
  },
  step(arena,player,craft,controls,dt){
    const boat=craft.obj,{helm:state}=boat,{seat}=boats[boat.craft]
    advanceHull(arena,boat,controls,dt)
    // The view follows the heading of this step. The fleet moves the body.
    settle(boat,arena.time)
    craft.v.copy(boat.v)
    craft.speed=state.run
    craft.throttle=clamp(state.power,-1,1)
    comeRound(player,craft,dt)
    outOf(boat,seat,player.eye)
    if(controls.rise>0)sound(arena,boat)
    if(craft.gun)workDeckGun(arena,player,craft,controls,dt)
  },
  view(player,craft,view,arena){
    chase(arena,craft,view,boats[craft.obj.craft].camera)
  },
  leave(arena,player,craft){
    const boat=craft.obj
    boat.stow?.()
    abandon(arena,boat)
    goAshore(arena,player,boat)
  },
  wreck(arena,boat,p,dir){
    if(boat.afloat)strikeBoat(arena,boat,p.clone(),dir?.lengthSq()>.1?dir.clone().negate():vec(0,1,0),boat.maxHp*2,8,boat.maxHp<100)
  },
  // The core has lowered the points. Show it.
  hurt(arena,player,craft,amount,p,dir){
    const boat=craft.obj
    if(boat.hp<=0||!boat.afloat)return
    boat.unpaid=true
    if(p.distanceToSquared(player.eye)<.01)return
    suffer(arena,boat,holeIn(arena,boat,p,near.copy(dir).negate().clone()),p,dir.clone().negate())
  }
}
export {helms}
