// What the player does with the tools: picking pieces up and throwing them,
// firing, and the flight of the shots until they hit something.
import { vec, TAU, UP, TOOLS, clamp, toVec } from './common.js'
import {onLand,waterPoint} from './world.js'
import {groundUnder,inCountry} from './terrain-contact.js'
import {advanceMelee} from './melee.js'
import {resolveContact} from './outcomes.js'
import { halfExtent, stepSize } from './physics.js'
import { breakTile, nearestTile } from './structure.js'
import { DEEDS } from './pay.js'
import { follow, RAM_SPEED } from './held-impact.js'
import { bridgeBlast } from './bridge-damage.js'
import { boatBlast } from './boat-damage.js'
import { fireRound, advanceRound, coolBarrel, bore } from './autocannon.js'
import { SLOT as CUTTER, fireCutter, coolCutter } from './cutter.js'
import { SLOT as SHOTGUN, fireShell, advanceShotgun } from './shotgun.js'
import { SLOT as CHARGES } from './charges.js'
import { intercept } from './missiles.js'
import { advanceShell } from './tank-gun.js'
import { launchVector, leadPath, markStrike } from './sighting.js'

const IMPULSE_RADIUS = 9.65
const METEOR = 1.3        // size of the rocks
const maxReach = 420

// Pull the closest visible piece loose. A grab may pick up a single
// window bay, a free rigid body or an intact roadside object.
export function grab(arena,origin,dir){
  if (arena.held) {
    const obj = arena.held
    const launch = launchVector(arena,origin,dir)
    arena.held = null
    arena.physics.hold(obj,false)
    const current = toVec(obj.body.linvel())
    const momentum = launch.sub(current)
    obj.body.applyImpulse(momentum.multiplyScalar(obj.mass),true)
    const spin = arena.scatter(2.9/Math.sqrt(1+obj.mass*.43))
    obj.body.setAngvel(spin.addScaledVector(obj.body.angvel(),.36),true)
    obj.thrown = 3.35
    arena.emit('throw',obj.p.clone(),1,dir)
    return true
  }
  const hit = arena.physics.ray(origin,dir,175,null,true)
  if (!hit) return false
  let obj = hit.obj
  const fitting = hit.fitting && arena.indoors.take(hit,dir)
  if (fitting) obj=fitting
  else if (obj.kind==='tower') {
    const picked = hit.tile?.alive ? hit : nearestTile(obj,hit.p)
    if (!picked) return false
    const {row,tile} = picked
    const plate = hit.part || [tile.slab,...tile.parts.filter(a=>!a.detail && a.s.y>1)].reduce((best,a)=>
      a.p.distanceToSquared(hit.p)<best.p.distanceToSquared(hit.p) ? a : best)
    // The held fitting has already left the roof. Only its neighbours
    // can become loose roof debris when the supporting bay breaks.
    if(hit.roof){
      const index=obj.crown.indexOf(plate)
      if(index<0)return false
      obj.crown.splice(index,1)
      obj.roofRevision=(obj.roofRevision||0)+1
    }
    breakTile(row,tile)
    arena.wound(obj,[tile],hit.p,'grab')
    arena.rebuild()
    // Lift the torn piece out of its frame before enabling collision. A
    // full-width panel otherwise starts embedded in its jagged neighbours.
    const out=hit.normal.lengthSq()>.1?hit.normal:dir.clone().negate()
    const p=plate.p.clone().addScaledVector(out,Math.min(1.75,origin.distanceTo(hit.p)*.55))
    obj = arena.piece({...plate,p},vec(),true)
  } else if (obj.military || obj.rail || obj.kind==='bridge' || obj.kind==='ground' || obj.kind==='ruin' || obj.kind==='falling' || obj.kind==='section' || obj.kind==='boat' || obj.kind==='structure') {
    return false
  } else {
    arena.activate(obj)
  }
  arena.held = obj
  obj.thrown = 0
  obj.grip = null
  obj.unpaid = false
  obj.deed = null
  arena.physics.hold(obj,true)
  obj.body.setAngvel(arena.scatter(.6),true)
  arena.emit('grab',obj.p.clone(),1)
  return true
}

// The viewer keeps full speed in slow motion. `pace` is how much faster than
// the city that is, and the grip has to keep up with it.
export function hold(arena,origin,dir,dt=stepSize,pace=1){
  const a=arena.held
  const radius=halfExtent(a.s,a.q,dir)
  const dist=Math.max(a.s.x,a.s.y,a.s.z)*.5+5
  const rush=follow(a,origin,dir,dt*pace)
  // The grip draws an object back from a wall. Rushing at the wall drives
  // the object into it instead.
  const hit=rush<RAM_SPEED && arena.physics.ray(origin,dir,dist+radius,a,true)
  const reach=hit ? clamp(hit.dist-radius-.28,radius+.8,dist) : dist
  const desired=origin.clone().addScaledVector(dir,reach)
  desired.y+=.22+.085*Math.sin(3.2*arena.time)
  desired.y=Math.max(desired.y,arena.streetHeight(desired)+halfExtent(a.s,a.q,UP)+.16)
  // A damped, force-limited servo preserves a sense of inertia. Heavier
  // targets lag the reticle, and solid walls still arrest the actual body.
  const response=1-Math.exp(-dt*pace*23/Math.sqrt(1+a.mass*.14))
  const v=desired.sub(a.p).multiplyScalar(9*pace).clampLength(0,112*pace)
  const delta=v.sub(a.body.linvel()).multiplyScalar(response).clampLength(0,1290*dt*pace*pace)
  a.body.applyImpulse(delta.multiplyScalar(a.mass),true)
  a.body.setAngvel(toVec(a.body.angvel()).lerp(vec(.035,.31,.025),response),true)
}

export function trigger(arena,origin,dir,weapon,fire,dt=stepSize){
  arena.beam = null
  if(arena.shotgun)advanceShotgun(arena,origin,dir,weapon,dt)
  if(arena.response?.hidden){
    arena.melee=null
    arena.waitForRelease=false
    return
  }
  if(arena.melee||TOOLS[weapon]?.reach)advanceMelee(arena,origin,dir,weapon,fire&&!arena.waitForRelease,dt)
  if (!fire) {
    arena.waitForRelease = false
    // A fresh tap still has to wait for the previous cutter pulse.
    return
  }
  if (arena.waitForRelease) return
  if (arena.held) {
    arena.grab(origin,dir)
    arena.waitForRelease = true
    return
  }
  if (TOOLS[weapon]?.reach||arena.cooldowns[weapon]>0) return
  if (weapon===4) {
    if (!arena.overheat) fireRound(arena,origin,dir)
    return
  }
  if (weapon===SHOTGUN) return fireShell(arena,origin,dir)
  arena.cooldowns[weapon] = TOOLS[weapon].cooldown
  if (weapon===CUTTER) return fireCutter(arena,origin,dir)
  if (weapon===CHARGES) {
    arena.charges?.use(origin,dir)
    arena.waitForRelease = true
    return
  }
  if (weapon===0) {
    arena.projectiles.push({kind:'impulse', p:origin.clone(), v:dir.clone().multiplyScalar(156), life:2.7})
    arena.emit('shoot',origin.clone(),1,dir)
    return
  }
  const hit = arena.physics.ray(origin,dir,maxReach,null,true)
  const surface=waterPoint(origin,dir,hit?.dist??maxReach)
  const target = surface||hit?.p || origin.clone().addScaledVector(dir,63)
  if (weapon===2) {
    if (hit&&!surface) target.addScaledVector(hit.normal,3.8)
    target.y = Math.max(6+Math.max(0,groundUnder(arena,target.x,target.z)),target.y)
    arena.wells.push({p:target,age:0,life:3.24,nextPulse:0})
    arena.emit('well',target.clone(),5)
  } else if (weapon===3) {
    // Falling projectiles are real swept trajectories. A roof or another
    // collapsing building may intercept a meteor before its marked point.
    if (!hit&&!surface) target.y = groundUnder(arena,target.x,target.z)
    // Vary the spread around the marked point. Only the leading rock
    // is aimed precisely, so repeat barrages don't draw a five-petal rim.
    const wild=inCountry(target.x,target.z),street=target.y-(wild?groundUnder(arena,target.x,target.z):0)<3&&onLand(target.x,target.z)
    const bearing=street?(arena.salvos||0)*2.39996+target.x*.063+target.z*.031:0
    for (let i=0;i<6;i++) {
      const a = bearing+i*TAU/5+(i&&street?arena.range(-.42,.42):0), r = i ? arena.range(street?6.6:8,16) : 0
      const destination = target.clone().add(vec(Math.cos(a)*r,0,Math.sin(a)*r))
      if(wild&&street)destination.y=groundUnder(arena,destination.x,destination.z)
      arena.meteors.push({destination,at:arena.time+i*.22,first:i===0})
    }
    arena.emit('meteor',target.clone(),14)
  }
}

// The last upgrade of the bolt: its first wall only gets a hole, and it bursts behind
// that, at the next thing in its way or after a few metres. Roofs and floors stop it: up
// there it does more harm outside.
const FUSE=6.5,PUNCH=9     // metres, and more rounds than any bay withstands
function pierces(arena,shot,hit,dir){
  const wall=hit.obj?.kind==='tower'&&!hit.roof&&Math.abs(hit.normal.y)<.5&&(hit.tile?.alive||hit.fitting)
  if(!wall||!arena.perks?.pierce||shot.kind!=='impulse'||shot.fuse!==undefined)return false
  shot.fuse=FUSE
  markStrike(arena,hit.p,hit.obj)
  arena.emit('pierce',hit.p.clone(),2,hit.normal)
  bore(arena,hit,dir,PUNCH)
  shot.p.copy(hit.p).addScaledVector(dir,.1)
  return true
}
// Behind the wall it sweeps aside what it has knocked loose. True once it has burst.
function bursts(arena,shot,dir,reach,radius){
  shot.p.addScaledVector(dir,reach)
  shot.fuse-=reach
  if(shot.fuse>0)return false
  arena.blast(shot.p.clone(),radius,dir,null,null,shot)
  return true
}

export function advanceShots(arena,dt){
  coolBarrel(arena,dt)
  coolCutter(arena,dt)
  while(arena.strikes.length&&arena.time-arena.strikes[0].time>.36)arena.strikes.shift()
  while (arena.meteors.length && arena.meteors[0].at<=arena.time) {
    const {destination,first} = arena.meteors.shift()
    if(first){
      arena.projectiles.push(leadPath(destination,arena.salvos++))
      continue
    }
    const v = vec(arena.range(-.23,-.12),-1,arena.range(-.23,.04)).normalize().multiplyScalar(148)
    const start = destination.clone().addScaledVector(v,-arena.range(.94,1.14))
    arena.projectiles.push({kind:'meteor',p:start,v,life:3.3,first})
  }
  for (let j=arena.projectiles.length-1;j>=0;j--) {
    const shot = arena.projectiles[j]
    arena.deed=DEEDS[shot.kind]??null
    if(shot.kind==='auto'){
      if(!advanceRound(arena,shot,dt))arena.projectiles.splice(j,1)
      continue
    }
    if(shot.kind==='shell'){
      if(!advanceShell(arena,shot,dt))arena.projectiles.splice(j,1)
      continue
    }
    const dir = shot.v.clone().normalize()
    const reach=shot.v.length()*dt+.015
    const hit = arena.physics.ray(shot.p,dir,reach,null,true)
    const surface=waterPoint(shot.p,dir,hit?.dist??reach)
    const contact=shot.kind==='impulse'&&arena.crowd?.personRay?.(shot.p,dir,hit?.dist??reach)
    const missile=shot.kind==='impulse'&&intercept(arena,shot.p,dir,hit?.dist??reach,dt)
    // Upgrades make a bolt larger, see upgrades.js.
    const grown=shot.kind==='impulse'?arena.perks?.blast??1:METEOR
    shot.life -= dt
    if (missile) arena.blast(missile,IMPULSE_RADIUS*grown,dir)
    else if (contact) {
      markStrike(arena,contact.p,{person:true})
      resolveContact(arena.crowd,contact,dir,9.5,'impulse')
      arena.emit('contact',contact.p)
      arena.blast(contact.p,IMPULSE_RADIUS*grown,dir)
    } else if (surface) {
      const r=(shot.kind==='impulse'?5.4:shot.first?12:9)*grown
      arena.emit('splash',surface,r)
      arena.shock(surface,r*.85,.45)
      bridgeBlast(arena,surface,r*.82)
      boatBlast(arena,surface,r*.82)
      arena.structures?.blast(surface,r*.82)
    } else if (shot.fuse!==undefined&&(!hit||hit.obj?.rubble)) {
      if(!bursts(arena,shot,dir,reach,IMPULSE_RADIUS*grown))continue
    } else if (hit&&pierces(arena,shot,hit,dir)) continue
    else if (hit) {
      if(shot.kind==='impulse'||shot.first)markStrike(arena,hit.p,hit.obj)
      const radius = (shot.kind==='impulse' ? IMPULSE_RADIUS : shot.first ? 17 : 13)*grown
      arena.blast(hit.p,radius,dir,hit,null,shot)
      if(shot.kind==='meteor'&&arena.craters&&hit.obj?.kind!=='bridge'&&onLand(hit.p.x,hit.p.z)){
        // A parked car or a loose fragment can be the first object
        // touched on the street. Let a near-ground impact reach the
        // floor beneath it without drilling through an intervening roof.
        const ground=groundUnder(arena,hit.p.x,hit.p.z)
        if(hit.obj.kind==='ground'||hit.p.y-ground<2.6&&hit.obj.kind!=='tower'){
          const bowl=arena.craters.hit(hit.p,radius,shot.first)
          if(bowl)arena.excavate(bowl,hit.p)
        }
      }
    } else {
      shot.p.addScaledVector(shot.v,dt)
      if (shot.life>0 && shot.p.y> -17) continue
    }
    arena.projectiles.splice(j,1)
  }
  arena.deed=null
}
