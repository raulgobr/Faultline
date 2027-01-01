// Gunfire of the units: aiming, the rounds in flight and what they do to the
// armor of the player.
import {vec,quat,clamp,TAU,FORWARD,UP} from './common.js'
import {updateUnit} from './fleet.js'
import {bridgeShot} from './bridge-damage.js'
import {shellStrike} from './autocannon.js'
import {waterPoint} from './world.js'
import {destination,relocate} from './navigation.js'
import {cover,obstacle} from './spawn-sight.js'
import {shotAt} from './pilot.js'
import {gravity,weight} from './gravity.js'

// They help and never fight. They come on their own calls, not with a star.
export const RESCUE={engine:true,ambulance:true,works:true}
const spare=vec(),sight=vec(),observer=vec(),flightDir=vec(),closest=vec()
const toward=vec(),turned=vec(),wanted=vec(),inverse=quat()
const settleTime=.64
// However many tanks are firing, they open at most two bays a second.
const BREACH_INTERVAL=.5

// `round` is the number of a rifle round. Every third one can be seen.
export function launch(response,unit,p,dir,speed,spread,heavy=false,shooter=unit,round=0){
  if(response.hidden||response.searching||response.player.arrival>0||!response.level||response.shots.length>=64)return
  const range=p.distanceTo(response.player.eye)
  // Project the miss cone onto a disc perpendicular to the shot. At
  // altitude even trained gunners struggle to track a distant flyer.
  if((response.player.flying||response.player.craft?.wings) && (range>36||response.player.eye.y-p.y>14)){
    const air=unit.kind==='helicopter'?.038:heavy?.059:.048
    spread=Math.max(spread,air)*(1+clamp((range-64)/185,0,.4))
  }
  const tangent=vec().crossVectors(dir,Math.abs(dir.y)>.96?FORWARD:UP).normalize()
  const normal=vec().crossVectors(dir,tangent)
  const angle=response.rng()*TAU,radius=spread*Math.sqrt(response.rng())
  const v=dir.clone().addScaledVector(tangent,radius*Math.cos(angle))
    .addScaledVector(normal,radius*Math.sin(angle)).setLength(speed)
  response.shots.push({p:p.clone(),v,life:2.6,heavy,unit,rifle:round>0,dark:round%3>0})
  shooter.lastShot=response.arena.time
  response.arena.emit(heavy?'cannon':round?'rifle':'enemyShot',p.clone(),heavy?4:1,dir,unit)
  return true
}

export function rifle(response,unit,muzzle,dir,shooter=unit){
  if(unit.hp>0&&response.canEngage(unit.kind,muzzle,unit)){
    response.launch(unit,muzzle,dir,218,unit.kind==='patrol'?.057:.026,false,shooter)
  }
}

export function aim(response,u,dt){
  const fireCrew=!!RESCUE[u.kind]
  const target=fireCrew?u.site:response.lastKnown
  const time=response.arena.time
  const heavy=u.kind==='tank'
  u.viewDistance=u.p.distanceTo(response.player.eye)
  u.fired=Math.max(0,u.fired-dt*5)
  u.cooldown-=dt
  const speed=heavy?112:191
  const dist=u.p.distanceTo(target)
  const aim=toward.subVectors(target,u.p)
  if(!response.hidden&&!response.searching&&!fireCrew){
    const age=time-(response.seenAt??time)
    if(response.lostAt===undefined&&age<.26)aim.addScaledVector(response.observedVelocity,clamp(dist/speed,0,.8)*.48+age)
    aim.y+=heavy?4.9*weight*(dist/speed)**2-.25:-.23
  }
  const local=turned.copy(aim).applyQuaternion(inverse.copy(u.q).invert())
  if(u.gun){
    // Aim from the trunnion. Its forward offset rotates with the turret.
    local.sub(u.turret.origin)
    const reach=Math.max(.001,Math.hypot(local.x,local.z))
    const k=Math.max(.001,reach+u.gun.rest.z)/reach
    local.x*=k
    local.z*=k
    local.y-=u.gun.rest.y
  }
  local.normalize()
  if(heavy){
    const progress=u.settleAt?clamp((u.settleAt-time)/settleTime,0,1):0
    u.settle=4*progress*(1-progress)
  }
  const muzzle=updateUnit(u,dt,time,local).applyQuaternion(u.q).add(u.p)
  if(fireCrew||u.kind==='patrol'||u.kind==='truck'||u.cooldown>0||dist<4||!response.canEngage(u.kind,muzzle,u)){
    if(u.settleAt){u.settleAt=0;u.cooldown=.28}
    return
  }
  const intended=wanted.copy(aim).add(u.p).sub(muzzle).normalize()
  const dir=FORWARD.clone().applyQuaternion(u.gun.q).applyQuaternion(u.q)
  const aligned=dir.dot(intended)
  if(u.settleAt&&time<u.settleAt){
    if(aligned<.9987){u.settleAt=0;u.cooldown=.28}
    return
  }
  const settled=!!u.settleAt
  if(heavy)u.settleAt=0
  if(aligned<(heavy?.99987:.9995))return
  const blocked=cover(response.arena,muzzle,dir,Math.max(.1,muzzle.distanceTo(target)-.06),u)
  if(blocked){u.cooldown=.205;return}
  if(heavy){
    // Check the actual sightline again at release. A shot arcing over a
    // wall must still be cancelled if the player ducked behind it.
    const line=sight.subVectors(response.player.eye,muzzle)
    const reach=line.length()
    if(reach<1||cover(response.arena,muzzle,line.multiplyScalar(1/reach),reach-.06,u)){
      u.cooldown=.34
      return
    }
    if(!settled){
      u.settleAt=time+settleTime
      response.arena.emit('turretSettle',muzzle.clone(),1,dir)
      return
    }
  }
  if(!response.launch(u,muzzle,dir,speed,heavy?.007:.014,heavy))return
  u.fired=1
  if(heavy)u.cooldown=3.12
  else if(++u.burst<(u.kind==='apc'?3:5))u.cooldown=.14
  else {u.burst=0;u.cooldown=1.6+response.rng()*.7}
}

export function hurt(response,shot){
  if(response.player.craft){
    if(!response.hidden&&!(response.player.arrival>0))shotAt(response,shot)
    return
  }
  const t=response.arena.time
  if(response.hidden||response.player.arrival>0||t-response.lastHurt<.22||response.arena.rules?.invulnerable)return
  const power=shot.power??(shot.heavy?1.5:shot.rifle?.5:.33)
  // A very strong shield limits incoming damage even at six stars. Only a
  // missile gets through it at once, and there are never many of those.
  const cap=shot.power??Math.min(power,Math.max(0,2.1*(t-response.lastHurt)))
  response.hp=Math.max(0,response.hp-cap/(response.arena.perks?.armor??1))
  response.hit=.54
  response.lastHurt=t
  response.bearing=Math.atan2(-shot.v.x,shot.v.z)
  response.arena.emit('armor',response.player.eye.clone(),power)
  if(response.hp>0)return
  response.disabled=t
  response.hp=100
  response.level=response.points=response.minorDamage=response.warning=0
  for(const m of response.missiles)m.blind=true
  response.searching=response.hadObservers=false
  response.lostAt=undefined
  response.arena.emit('disabled',response.player.eye.clone(),1)
  if(response.arena.held){
    response.arena.physics.hold(response.arena.held,false)
    response.arena.held.body.enableCcd(false)
    response.arena.held=null
  }
  const pad=destination(response.arena,3,96,'air',66)
  if(!relocate(response.arena,response.player,pad))response.player.respawn(response.arena)
  response.player.arrival=4
}

export function advanceShots(response,dt){
  const center=spare.copy(response.player.eye).addScaledVector(UP,-.38)
  for(let i=response.shots.length-1;i>=0;i--){
    const s=response.shots[i]
    if(s.heavy)s.v.y-=gravity*dt
    const d=s.v.length()*dt,dir=flightDir.copy(s.v).normalize()
    const owner=s.unit.body?s.unit:null
    // Whatever hits the vehicle of the player has found its target.
    const {craft}=response.player,block=(craft?obstacle:cover)(response.arena,s.p,dir,d,owner)
    const sea=waterPoint(s.p,dir,block?.dist??d)
    const miss=closest.subVectors(center,s.p)
    const along=Math.max(0,dir.dot(miss))
    // Wait until the closest approach is actually reached. Early endpoint
    // hits could otherwise penetrate cover in the next simulation step.
    let struck=!!craft&&block?.obj===craft.obj&&!response.hidden
    if(!craft&&along<=d&&!response.hidden&&!response.player.arrival&&(!block||along<block.dist)){
      const distance=miss.addScaledVector(dir,-along).length()
      if(distance<(s.heavy?1.55:.91)){
        // A round skimming the far side of a slab can still pass close
        // to the player. Check the lateral gap before applying armor loss.
        struck=distance<.03||!cover(response.arena,observer.copy(s.p).addScaledVector(dir,along),
          miss.multiplyScalar(1/distance),distance,owner)
      }
    }
    if(struck){
      response.hurt(s)
    }else if(sea){
      response.arena.emit('splash',sea,s.heavy?3.7:.5)
    }else if(block){
      response.arena.emit(s.heavy?'pierce':'spark',block.p,s.heavy?3.5:.32,block.normal)
      if(s.heavy&&response.arena.time>=response.nextBreach&&shellStrike(response.arena,block,dir))
        response.nextBreach=response.arena.time+BREACH_INTERVAL
      if(block.obj?.kind==='bridge')bridgeShot(response.arena,block,s.heavy?'heavy':'light',dir)
      else if(block.obj?.kind==='structure')response.arena.structures?.shot(block,s.heavy?'heavy':'light',dir)
    }else{
      s.p.addScaledVector(s.v,dt)
      s.life-=dt
      if(s.life>0)continue
    }
    response.shots.splice(i,1)
  }
}
