import {vec,quat,clamp,FORWARD} from './common.js'
import {updateUnit} from './fleet.js'
import {cover} from './spawn-sight.js'
import {RESCUE} from './response-fire.js'
import {RAILS} from './fighter-model.js'
import {fireBomb,fireRocket,fireMissile,lightFlare} from './pilot-air-shots.js'

// What the player's aircraft fire. The left trigger: rockets from the helicopter, two
// at a time, and the cannon of the jet, together with a missile whenever a target is
// locked. The second one: the gun under the nose, or a bomb.
// A rack is filled again one by one, a gun has to cool down. `ready` is for the panel.
const rack=(name,count,every,refill,pair=1)=>({name,left:count,count,every,refill,pair,wait:0,fill:0,ready:1})
const gun=(name,every,warm)=>({name,every,warm,wait:0,heat:0,hot:false,ready:1})
const COOLS=.42,AGAIN=.3    // of its heat a second, and where a hot gun fires again
const LOCK={helicopter:{cone:.985,range:460,time:.45},jet:{cone:.965,range:1100,time:.5}}
const LOOK=.1,NEAR_MARK=15  // seconds between two looks, metres from the point of X
const PODS=[-1,1].map(side=>vec(side*2.482,-1.003,-2.05))
const RACK=vec(0,-1.7,.8)
const NOSE_SPEED=390,CANNON_SPEED=820
const OFF=.12               // radians that the cannon reaches off the middle line
const FLARES={every:6.5,burst:6,shakes:.62,range:480}
const MOUNT=[3.4,2.8,-1.47,.55]

export function loadArms(craft){
  const jet=craft.wings==='jet'
  craft.weapons=jet?[gun('Cannon',.07,.021),rack('Bombs',4,.38,3.4),rack('Missiles',4,.9,4.6)]:
    [rack('Rockets',8,.36,1.7,2),gun('Nose gun',.115,.034)]
  craft.muzzleSpeed=jet?CANNON_SPEED:NOSE_SPEED
  craft.lock=null
  // `burst` are those that still follow, not a stock: the panel shows every `left`.
  craft.flares={ready:1,burst:0,wait:0}
  craft.aiming={at:0,side:1,muzzle:vec()}
  if(!jet)craft.obj.mount=MOUNT
}

function tend(w,dt){
  w.wait=Math.max(0,w.wait-dt)
  if(w.heat!==undefined){
    w.heat=Math.max(0,w.heat-dt*COOLS)
    if(w.heat<AGAIN)w.hot=false
    w.ready=w.hot?1-(w.heat-AGAIN)/(1-AGAIN):1
    return
  }
  if(w.left<w.count){
    w.fill+=dt/w.refill
    if(w.fill>=1){
      w.fill=0
      w.left=Math.min(w.count,w.left+w.pair)
    }
  }else w.fill=0
  w.ready=w.left?1:w.fill
}
function warm(w){
  w.wait=w.every
  w.heat+=w.warm+COOLS*w.every
  if(w.heat>=1)w.hot=true
}

const way=vec(),dir=vec(),from=vec(),local=vec(),inverse=quat(),speed=vec()
const alive=o=>!!o&&!(o.hp<=0)&&!o.failing&&!o.wrecked
// The enemy that X marks, else the one nearest to the crosshair that is in sight.
function choose(arena,player,craft,{cone,range}){
  const {mark,obj}=craft,{eye}=player,units=arena.response?.units
  let best=null,least=Infinity
  const weigh=o=>{
    if(!alive(o)||RESCUE[o.kind]||!o.p)return
    way.subVectors(o.p,eye)
    const d=way.length()
    if(d>range||d<6)return
    const off=way.dot(player.dir)/d,near=mark?o.p.distanceTo(mark):0
    if(mark?near>NEAR_MARK:off<cone)return
    const rank=mark?near:(1-off)*600+d*.02
    if(rank<least){least=rank;best=o}
  }
  if(units)for(let i=0;i<units.length;i++)weigh(units[i])
  // While it is away or under water nothing of it can be aimed at.
  if(arena.boss?.target)weigh(arena.boss)
  if(!best||best===arena.boss)return best
  way.subVectors(best.p,eye)
  const d=way.length(),wall=cover(arena,eye,way.divideScalar(d),d,obj)
  return wall&&wall.obj!==best?null:best
}
function seek(arena,player,craft,dt){
  const state=craft.aiming,rule=LOCK[craft.wings]
  if(arena.time>=state.at){
    state.at=arena.time+LOOK
    const found=choose(arena,player,craft,rule)
    if(found!==craft.lock?.obj)craft.lock=found?{obj:found,ready:0}:null
  }
  if(!craft.lock)return
  if(alive(craft.lock.obj))craft.lock.ready=Math.min(1,craft.lock.ready+dt/rule.time)
  else craft.lock=null
}
const locked=craft=>craft.lock?.ready>=1?craft.lock.obj:null

function round(arena,craft,w,muzzle,wanted,pace,more){
  warm(w)
  const v=dir.copy(wanted).add(arena.scatter(.0035)).normalize().clone().multiplyScalar(pace).add(speed)
  arena.projectiles.push({kind:'auto',p:muzzle.clone(),v,life:1.3,mounted:true,...more})
  arena.emit('rifle',muzzle.clone(),1.8,dir.clone(),craft.obj)
}

// The gun under the nose turns to the crosshair by itself.
function noseGun(arena,craft,controls,dt){
  const u=craft.obj,w=craft.weapons[1]
  from.copy(u.gun.p).applyQuaternion(u.q).add(u.p)
  way.subVectors(craft.aim.p,from).normalize()
  local.copy(way).applyQuaternion(inverse.copy(u.q).invert())
  const muzzle=craft.aiming.muzzle.copy(updateUnit(u,dt,arena.time,local)).applyQuaternion(u.q).add(u.p)
  u.fired=Math.max(0,u.fired-dt*9)
  if(!controls.second||w.wait||w.hot)return false
  // As far as it can turn, it fires along its barrel.
  dir.copy(FORWARD).applyQuaternion(u.gun.q).applyQuaternion(u.q)
  round(arena,craft,w,muzzle,dir.dot(way)>.96?way:dir,NOSE_SPEED)
  u.fired=1
  return true
}
function rockets(arena,craft,controls){
  const u=craft.obj,w=craft.weapons[0]
  if(!controls.fire||w.wait||w.left<2)return false
  w.wait=w.every
  w.left-=2
  for(const pod of PODS){
    from.copy(pod).applyQuaternion(u.q).add(u.p)
    fireRocket(arena,craft,from,dir.copy(FORWARD).applyQuaternion(u.q),locked(craft))
  }
  return true
}
function cannon(arena,craft,controls,dt){
  const u=craft.obj,w=craft.weapons[0],muzzle=craft.aiming.muzzle
  muzzle.copy(updateUnit(u,dt,arena.time,FORWARD)).applyQuaternion(u.q).add(u.p)
  if(!controls.fire||w.wait||w.hot)return false
  way.subVectors(craft.aim.p,muzzle).normalize()
  dir.copy(FORWARD).applyQuaternion(u.q)
  const off=Math.acos(clamp(dir.dot(way),-1,1))
  if(off>OFF)way.lerp(dir,1-OFF/off).normalize()
  round(arena,craft,w,muzzle,way,CANNON_SPEED,{heft:2})
  return true
}
// One at a time for each target, or a held trigger would empty the rails on it.
function chased(arena,target){
  for(const shot of arena.hangar.shots)if(shot.kind==='missile'&&shot.target===target)return true
  return false
}
function missiles(arena,craft,controls){
  const u=craft.obj,w=craft.weapons[2],target=locked(craft)
  u.stores=w.left
  if(!controls.fire||!target||w.wait||!w.left||chased(arena,target))return false
  w.wait=w.every
  from.copy(RAILS[RAILS.length-w.left]).applyQuaternion(u.q).add(u.p)
  w.left--
  fireMissile(arena,craft,from,target)
  return true
}
function bombs(arena,craft,controls){
  const u=craft.obj,w=craft.weapons[1]
  if(!controls.second||w.wait||!w.left||craft.flight.ground)return false
  w.wait=w.every
  w.left--
  fireBomb(arena,craft,from.copy(RACK).applyQuaternion(u.q).add(u.p))
  return true
}

// The gun comes first: it also moves the parts of the model.
const triggers={helicopter:[noseGun,rockets],jet:[cannon,missiles,bombs]}
export function workArms(arena,player,craft,controls,dt){
  const haste=dt/(arena.perks?.cooldown??1),{flares}=craft
  for(const w of craft.weapons)tend(w,haste)
  speed.copy(craft.v)
  seek(arena,player,craft,dt)
  let fired=false
  for(const work of triggers[craft.wings])if(work(arena,craft,controls,dt))fired=true
  if(fired)arena.response?.event('shoot',player.eye,1)
  flares.wait=Math.max(0,flares.wait-haste)
  flares.ready=1-flares.wait/FLARES.every
  if(craft.wings==='jet'&&controls.rise<0)dropFlares(arena,player,craft)
  while(flares.burst&&arena.time>=flares.next){
    flares.burst--
    flares.next+=.09
    from.set(0,-.6,2).applyQuaternion(craft.obj.q).add(craft.obj.p)
    lightFlare(arena,from,craft.v,flares.burst%2?1:-1)
  }
}

// Burns brighter than any engine: the seeker of the nearest missile follows it, though
// not every time. One that has seen through it once is not fooled again.
export function dropFlares(arena,player,craft){
  const {flares}=craft,r=arena.response
  if(flares.wait>0)return false
  flares.wait=FLARES.every
  flares.ready=0
  flares.burst=FLARES.burst
  flares.next=arena.time
  arena.emit('flares',craft.obj.p.clone(),1,null,craft.obj)
  let nearest=null,least=FLARES.range
  for(const m of r?.missiles??[]){
    const d=m.p.distanceTo(player.eye)
    if(!m.blind&&!m.wise&&d<least){least=d;nearest=m}
  }
  if(!nearest)return true
  if(r.rng()<FLARES.shakes){
    nearest.blind=true
    nearest.homing=false
    nearest.goal.copy(craft.obj.p).addScaledVector(craft.v,-.5)
    nearest.goal.y-=30
  }else nearest.wise=true
  return true
}
