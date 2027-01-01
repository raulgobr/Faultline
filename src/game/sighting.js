import {vec,clamp,ARMOR_DELAY} from './common.js'
import {gravity} from './physics.js'
import {waterPoint} from './world.js'
import {groundUnder} from './terrain-contact.js'

// The barrel adds a fixed-length perturbation to a unit vector. The tangent
// from the muzzle to that sphere gives the outermost possible trajectory.
export function dispersion({time,lastRound,heat=0}){
  return (time-lastRound<.31?.0038:0)+heat*heat*.012
}
export function coneRadius(spread,fov,height){
  return height*.5*spread/(Math.sqrt(1-spread*spread)*Math.tan(fov*Math.PI/360))
}

export function launchVector(arena,origin,dir){
  const obj=arena.held
  const target=arena.physics.ray(origin,dir,420,obj,true)
  const aim=target?target.p.clone().sub(obj.p):dir.clone()
  const speed=clamp(108*Math.pow(.62+obj.mass*.54,-.205),57,116)
  const flight=Math.min(1.7,aim.length()/speed)
  if(aim.normalize().dot(dir)<.35)aim.copy(dir)
  aim.y+=gravity*flight*.5/speed
  aim.normalize()
  const v=obj.body.linvel()
  const lateral=vec(v.x,v.y,v.z).addScaledVector(aim,-aim.dot(v)).clampLength(0,20)
  return aim.multiplyScalar(speed).addScaledVector(lateral,.37)
}

export function throwState(arena,origin,dir){
  const obj=arena.held
  const v=launchVector(arena,origin,dir)
  // Probe the next few metres of release with every collision shape. An
  // intended far wall is a target, whereas a near jamb can catch a wheel.
  const range=clamp(v.length()*.041,2.4,4.6)
  if(arena.physics.launchBlocked(obj,v.normalize(),range))return 'blocked'
  const dist=Math.max(obj.s.x,obj.s.y,obj.s.z)*.5+5
  return obj.p.distanceTo(origin)>dist+1.5?'pulling':'clear'
}

// Pick the lead angle from the salvo number. Hovering over a target cannot
// consume random numbers, so aim and launch agree even after a long hold.
export function leadPath(destination,serial){
  const index=(serial||0)%5
  const v=vec(-.14-.019*index,-1,-.18+.051*((index*3)%5)).normalize().multiplyScalar(148)
  return {p:destination.clone().addScaledVector(v,-1.06),v,life:3.3,first:true,destination,kind:'meteor'}
}
export function meteorSight(arena,origin,dir){
  const flying=arena.projectiles.find(a=>a.first&&a.kind==='meteor')
  if(!flying&&arena.cooldowns[3]>0)return null
  let shot=flying
  if(!shot){
    const picked=arena.physics.ray(origin,dir,420,null,true)
    const surface=waterPoint(origin,dir,picked?.dist??420)
    const target=surface||picked?.p||origin.clone().addScaledVector(dir,63)
    if(!picked&&!surface)target.y=groundUnder(arena,target.x,target.z)
    shot=leadPath(target,arena.salvos)
  }
  const along=shot.v.clone().normalize()
  const hit=arena.physics.ray(shot.p,along,shot.life*shot.v.length(),null,true)
  const sea=waterPoint(shot.p,along,hit?.dist??shot.life*shot.v.length())
  if(sea)return {p:sea,early:false,live:!!flying,distance:origin.distanceTo(sea)}
  if(!hit)return null
  const early=shot.destination.clone().sub(hit.p).dot(along)>.55
  return {p:hit.p,early,live:!!flying,distance:origin.distanceTo(hit.p)}
}

export function markStrike(arena,p,obj){
  // A splash award or a later chain reaction must not mark a missed shot.
  const direct=!!(obj?.vehicle||obj?.military||obj?.person||obj?.kind==='boat')
  const cues=arena.strikes??=[]
  if(cues.length>=3)cues.shift()
  cues.push({p:p.clone(),direct,time:arena.time})
}

// Use the camera quaternion and the same vertical FOV as the world pass.
// Impact markers disappear outside the image. A selected meteor can still
// point toward a roof just outside the image.
export function projectSight(p,view,atEdge=false){
  const d=p.clone().sub(view.eye).applyQuaternion(view.q.clone().invert())
  if(d.z>-.05)return null
  const r=-d.z*Math.tan(view.fov*Math.PI/360)
  let x=d.x/(r*view.aspect),y=-d.y/r
  const edge=Math.max(Math.abs(x)/.91,Math.abs(y)/.82)
  if(atEdge&&edge>1){x/=edge;y/=edge}
  else if(Math.abs(x)>1||Math.abs(y)>1)return null
  return {x:(1+x)*50,y:(1+y)*50,clipped:atEdge&&edge>1}
}

export function armorStatus(r){
  const hp=r?.hp??100
  const remaining=hp>=100?0:clamp(ARMOR_DELAY-(r.arena.time-r.lastHurt),0,ARMOR_DELAY)
  return {hp,remaining,ratio:remaining/ARMOR_DELAY}
}

export function wellEnvelope(field){
  const since=field.age-(field.pulseAt??0)
  const final=field.nextPulse>=field.life
  const until=(final?field.life:field.nextPulse)-field.age
  const beat=clamp(1-since/(final?.155:.13),0,1)
  const ring=clamp(until/(final?.16:.44),0,1)
  return {final,beat,ring}
}
