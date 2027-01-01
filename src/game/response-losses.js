// Units that are lost: damage and wrecks, a helicopter that loses control and
// a crew that gives up its vehicle to the player.
import {vec,clamp,FORWARD,UP,MAT} from './common.js'
import {updateUnit,rememberRotor,strikeRotor} from './fleet.js'
import {deflectUnit} from './dispatch.js'
import {strikeCraft} from './pilot.js'
import {wound} from './sortie.js'
import {blame} from './score.js'
import {CHARRED} from './finishes.js'
import {RESCUE} from './response-fire.js'
import {gravity} from './gravity.js'

// Seconds before a lost unit of a kind is replaced.
export const period={patrol:10,engine:7,helicopter:18,apc:13,tank:15,fighter:16,truck:14,ambulance:9,works:9}

export function loseControl(response,u,dir){
  // Drop the autopilot permanently. From here on only momentum, the
  // failing rotor's residual thrust, gravity and contacts move the craft.
  response.arena.activate(u)
  u.failing=true
  u.unpaid=!!response.arena.unpaid
  u.failureAt=response.arena.time
  u.smokeAt=0
  u.fired=0
  u.v.y=Math.min(0,u.v.y)
  u.body.setLinvel(u.v,true)
  u.body.enableCcd(true)
  const side=dir.x*Math.cos(u.orbit)-dir.z*Math.sin(u.orbit)>0?1:-1
  const severity=1-u.hp/u.maxHp
  u.body.setAngvel(vec(.31+severity*.48,side*(1.17+severity*1.41),side*.62),true)
  u.body.setAngularDamping(.19)
  u.rotorPower=.6+.34*u.hp/u.maxHp
  rememberRotor(u)
}

export function descend(response,u,dt,t){
  const age=t-u.failureAt
  u.v.copy(u.body.linvel())
  u.speed=u.v.length()
  u.viewDistance=u.p.distanceTo(response.player.eye)
  // Lift follows the tilted rotor and falls with the square of its speed.
  u.rotorPower*=Math.exp(-dt*(.31+.47*(1-u.hp/u.maxHp)))
  if(u.body.isSleeping() || age>13){
    u.crashed=true
    response.damage(u,u.p,u.hp)
    return
  }
  const lift=UP.clone().applyQuaternion(u.q).multiplyScalar(gravity*u.mass*dt*u.rotorPower**2)
  u.body.applyImpulse(lift,true)
  if(t>=u.smokeAt){
    // Keep adjacent plumes connected as the airframe accelerates.
    u.smokeAt=t+clamp(1.05/Math.max(1,u.speed),.031,.105)
    response.arena.emit('exhaust',vec(0,1.3,1.4).applyQuaternion(u.q).add(u.p),1.25-u.hp/u.maxHp*.55,u.v)
  }
  updateUnit(u,dt,t,FORWARD)
  strikeRotor(response.arena,u)
}

// The crew of a vehicle that the player takes over is out of the game.
export function surrender(response,u){
  const i=response.units.indexOf(u)
  if(i>=0){
    response.units.splice(i,1)
    response.reserve[u.kind]=response.arena.time+period[u.kind]
  }
  const j=response.parked.indexOf(u)
  if(j>=0)response.parked.splice(j,1)
  // Its wheels may still be on the ramp of the craft that brought it.
  for(const {rolling} of response.arena.landings??[]){
    const k=rolling.indexOf(u)
    if(k>=0)rolling.splice(k,1)
  }
}

export function damage(response,u,p,amount,dir=UP,contactImpulse=null){
  if(u===response.player.craft?.obj)return strikeCraft(response.arena,response.player,u.submerged?Infinity:amount,p,dir)
  if(u.boss)return u.boss.struck(u,p,amount,dir)
  if(!u.military||!u.body||u.hp<=0||amount<=0)return
  // Whoever brought an aircraft down is credited when it finally crashes.
  if(u.failing&&u.unpaid&&!response.arena.unpaid)return blame(response.arena,true,()=>response.damage(u,p,amount,dir,contactImpulse))
  // One that stands around without a crew has nobody to fight for it.
  if(u.kind==='fighter'&&!u.crashed&&!u.offDuty){
    wound(response,u,p,amount,dir)
    if(amount>8){
      response.contact={kind:u.kind,p:u.p,hp:u.hp,maxHp:u.maxHp,failing:u.failing,until:response.arena.time+(u.failing?1.55:.59)}
      response.arena.award(u.p,35)
    }
    return
  }
  u.hp=Math.max(0,u.hp-amount)
  const aircraft=u.kind==='helicopter'
  if(aircraft && u.hp>0 && !u.failing && !u.offDuty)response.loseControl(u,dir)
  if(amount>8){
    const duration=u.hp>0&&!u.failing ? .59 : 1.55
    response.contact={kind:u.kind,p:u.p,hp:u.hp,maxHp:u.maxHp,failing:u.failing,until:response.arena.time+duration}
  }
  if(u.hp>0){
    if(!aircraft&&contactImpulse)deflectUnit(u,contactImpulse,p)
    response.arena.emit('spark',p.clone(),Math.min(amount*.04,3),dir)
    if(amount>8)response.arena.award(u.p,35)
    return
  }
  const t=response.arena.time
  u.military=false
  u.wrecked=u.hit=true
  if(!u.offDuty)response.reserve[u.kind]=t+period[u.kind]
  else response.lines?.lose(u)
  u.crew=null
  response.arena.activate(u)
  if(!u.failing&&!u.dislodged)u.body.setLinvel(u.v,true)
  u.body.enableCcd(true)
  const away=dir.clone().normalize()
  if(aircraft)away.y=Math.min(away.y,-.32)
  else away.y+=.62
  const impulse=away.multiplyScalar(u.mass*Math.min(15,14*Math.sqrt(2.4/u.mass)))
  const point=p.clone().sub(u.p).clampLength(0,1.3).add(u.p)
  if(!u.crashed)response.arena.kick(u,impulse,point)
  if(aircraft){
    if(!u.failing)u.body.setAngvel(vec(.54,1.42,.86),true)
    if(!u.rotorFrame)rememberRotor(u)
    u.failing=false
    u.lostLift=t
  }
  // The simple renderer draws a list of its own, which shares the blades.
  for(const a of new Set([...u.full,...u.plain??[]])){
    a.color=((a.color&0xfcfcfc)>>>2)+0x110d09
    a.coverage=CHARRED
    if(a.mat===MAT.GLASS)a.cabin=undefined
    // Stripes, letters and floor plates burn like the sheet they are on.
    if(a.mat===MAT.PLAIN&&!a.param)a.mat=MAT.METAL
    if(a.mat===MAT.GLOW)a.mat=MAT.PLAIN
  }
  u.parts=u.full
  u.unpaid=!!response.arena.unpaid
  response.wrecks.push({u,at:t+24,burst:!u.submerged&&!u.landed,airborne:aircraft&&!u.submerged,unpaid:!!response.arena.unpaid})
  if(!response.arena.unpaid)response.arena.score.destroy(u)
  response.arena.award(u.p,RESCUE[u.kind]?150:u.kind==='fighter'?1500:620,'vehicle')
  if(!u.submerged)response.arena.emit('fire',u.p.clone(),u.kind==='tank'?4.2:3,null,u)
}
