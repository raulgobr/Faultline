import {vec,quat,clamp,FORWARD} from './common.js'
import {onLand,waterPoint,WATER} from './world.js'
import {updateUnit} from './fleet.js'
import {intercept} from './missiles.js'
import {markStrike} from './sighting.js'
import {gravity} from './physics.js'

// The guns of a vehicle that the player drives. The crosshair gives the point, the
// turret follows it at its own speed, and a shot only leaves the barrel when that
// points where the crosshair is. So it always goes where the player aimed.
//   reload   seconds, speed  m/s, mount  see `mounts` in fleet.js: a driven gun
//            reaches further down and up than those of the crews
export const guns={
  tank:{reload:2.8,speed:430,mount:[.82,.5,-.24,.6],shell:true,kick:.34},
  apc:{reload:.17,speed:371,mount:[1.6,1.1,-.3,1.05],burst:9,cool:1.1,kick:.012}
}
const COAX={every:.085,speed:371,spread:.0026,at:[.42,-.02]}
const ALIGNED=.0045       // radians between the barrel and the aim
const PATIENCE=3.2        // a click waits this long for the turret to come round
const RADIUS=9,CRATER=5.6 // metres of a shell's blast, and of its hole in a street
const DIRECT=70           // damage of a direct hit, besides the blast: one for a carrier, two for a tank

const aim=vec(),local=vec(),barrel=vec(),wanted=vec(),trunnion=vec(),muzzle=vec(),inverse=quat(),way=vec()

// Turns turret and gun towards the point under the crosshair and leaves muzzle,
// barrel and wanted direction for the shots. Returns the angle that is left.
function lay(arena,u,craft,dt){
  const gun=guns[u.kind]
  trunnion.copy(u.gun.p).applyQuaternion(u.q).add(u.p)
  aim.subVectors(craft.aim.p,u.p)
  // Lift the barrel by what the shell falls on its way.
  const flight=craft.aim.p.distanceTo(trunnion)/gun.speed
  aim.y+=.5*gravity*flight*flight
  local.copy(aim).applyQuaternion(inverse.copy(u.q).invert()).sub(u.turret.origin)
  const reach=Math.max(.001,Math.hypot(local.x,local.z))
  const k=Math.max(.001,reach+u.gun.rest.z)/reach
  local.x*=k
  local.z*=k
  local.y-=u.gun.rest.y
  local.normalize()
  muzzle.copy(updateUnit(u,dt,arena.time,local)).applyQuaternion(u.q).add(u.p)
  trunnion.copy(u.gun.p).applyQuaternion(u.q).add(u.p)
  barrel.copy(FORWARD).applyQuaternion(u.gun.q).applyQuaternion(u.q)
  wanted.subVectors(aim.add(u.p),trunnion).normalize()
  const pitch=Math.asin(clamp(local.y,-1,1)),[,,low,high]=u.mount
  // Beyond the end of its travel the gun points as far as it can.
  craft.gun.limited=pitch<low-.002||pitch>high+.002
  return Math.acos(clamp(barrel.dot(wanted),-1,1))
}

// `controls.fire` main gun, `controls.second` machine gun beside it.
export function workGuns(arena,player,craft,controls,dt){
  const u=craft.obj,gun=guns[u.kind],state=craft.gun,quick=arena.perks?.cooldown??1
  u.fired=Math.max(0,u.fired-dt*(gun.shell?2.2:9))
  state.wait=Math.max(0,state.wait-dt)
  state.pause=Math.max(0,state.pause-dt)
  // X leads for the gun that fires.
  craft.muzzleSpeed=controls.second&&!controls.fire&&gun.shell?COAX.speed:gun.speed
  const off=lay(arena,u,craft,dt)
  state.off=off
  state.ready=1-state.wait/((gun.shell?gun.reload:gun.cool)*quick)
  state.asked=controls.fire?PATIENCE:Math.max(0,(state.asked??0)-dt)
  const aligned=off<ALIGNED||state.limited&&off<.9
  if(state.asked>0&&!state.wait&&aligned){
    if(!controls.fire)state.asked=0
    fire(arena,player,craft,gun,quick)
  }
  if(!controls.fire&&!gun.shell)state.rounds=0
  if(controls.second&&gun.shell&&!state.pause)coax(arena,u,state)
}

function fire(arena,player,craft,gun,quick){
  const u=craft.obj,state=craft.gun
  const dir=(state.limited?barrel:wanted).clone()
  if(gun.shell)state.wait=gun.reload*quick
  else{
    state.wait=gun.reload
    if(++state.rounds>=gun.burst){state.rounds=0;state.wait=gun.cool*quick}
  }
  u.fired=1
  const from=clearMuzzle(arena,u,dir)
  if(gun.shell){
    arena.projectiles.push({kind:'shell',p:from,v:dir.clone().multiplyScalar(gun.speed),life:2.4,source:u,heavy:true})
    arena.emit('tankShot',from.clone(),5,dir,u)
  }else{
    arena.projectiles.push({kind:'auto',p:from,v:dir.clone().multiplyScalar(gun.speed),life:1.3,mounted:true})
    arena.emit('rifle',from.clone(),1.8,dir,u)
  }
  arena.response?.event('shoot',player.eye,1)
  // The hull takes the recoil at the height of the gun and rocks on its springs.
  u.body.applyImpulseAtPoint(way.copy(dir).multiplyScalar(-u.mass*gun.kick),trunnion,true)
}
// Nothing can stand between the breech and the muzzle and stay unharmed: a wall in
// front of the bow is hit, not skipped.
function clearMuzzle(arena,u,dir){
  const reach=muzzle.distanceTo(trunnion),block=arena.physics.ray(trunnion,dir,reach,u,true)
  return trunnion.clone().addScaledVector(dir,block?Math.max(0,block.dist-.05):reach)
}
function coax(arena,u,state){
  state.pause=COAX.every
  const dir=(state.off<.05?wanted:barrel).clone().add(arena.scatter(COAX.spread)).normalize()
  const from=vec(COAX.at[0],COAX.at[1],-1.1).applyQuaternion(u.gun.q).applyQuaternion(u.q).add(trunnion)
  arena.projectiles.push({kind:'auto',p:from,v:dir.multiplyScalar(COAX.speed),life:1.1,mounted:true,light:true})
  arena.emit('rifle',from.clone(),1.4,barrel,u)
  arena.response?.event('shoot',u.p,1)
}

// A shell in flight. It goes off at the first thing in its way.
export function advanceShell(arena,shot,dt){
  shot.v.y-=gravity*dt
  const dir=way.copy(shot.v).normalize().clone(),reach=shot.v.length()*dt+.01
  const missile=intercept(arena,shot.p,dir,reach,dt)
  if(missile){burst(arena,shot,missile,dir,null);return false}
  const hit=arena.physics.ray(shot.p,dir,reach,shot.source?.body?shot.source:null,true)
  const surface=waterPoint(shot.p,dir,hit?.dist??reach)
  const contact=arena.crowd?.personRay?.(shot.p,dir,hit?.dist??reach)
  if(contact){
    markStrike(arena,contact.p,{person:true})
    burst(arena,shot,contact.p,dir,null)
    return false
  }
  if(surface){
    arena.emit('splash',surface,7)
    arena.shock(surface,RADIUS*.8,.5,shot.source)
    arena.blast(surface.clone().setY(WATER+.3),RADIUS*.55,dir,null,shot.source,shot)
    return false
  }
  if(hit){
    markStrike(arena,hit.p,hit.obj)
    burst(arena,shot,hit.p,dir,hit)
    return false
  }
  shot.p.addScaledVector(shot.v,dt)
  shot.life-=dt
  return shot.life>0&&shot.p.y>-17
}
function burst(arena,shot,p,dir,hit){
  const obj=hit?.obj
  if(obj?.military)arena.response?.damage(obj,p,DIRECT,dir)
  // Armour piercing: what it strikes goes up, not only what stands around it.
  else if(obj?.vehicle)arena.damageVehicle(obj,p,hit.normal,.8)
  arena.blast(p,RADIUS,dir,hit,shot.source,shot)
  if(obj?.kind!=='ground'||!onLand(p.x,p.z))return
  const bowl=arena.craters?.hit(p,CRATER,false)
  if(bowl)arena.excavate(bowl,p)
}
