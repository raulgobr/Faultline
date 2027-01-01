// The harm that the tools do to the city: the cutter beam, the pull of a well,
// a blast and the pressure wave that goes out from it.
import { vec, UP, clamp, toVec } from './common.js'
import { halfExtent } from './physics.js'
import { breakTile, nearestTile, fracture, blastExposure } from './structure.js'
import { roofStrike,ejectRoof } from './meteor-roof.js'
import { liftPeople } from './crowd-lift.js'
import { bridgeShot,bridgeBlast } from './bridge-damage.js'
import { boatShot,boatBlast } from './boat-damage.js'
import { shaken } from './petrol.js'
import { breaks } from './indoor-pieces.js'
import { openStacks } from './areas/docks-stacks.js'
import { adrift,graspUnits } from './well-units.js'
import { remember } from './score.js'
import { onArmor,onSteel,sweep } from './cutter.js'

// One car blowing up beside another lifts it no faster than this.
const carLift=5.5

export function cut(arena,hit,dir){
  const {p,obj}=hit
  arena.emit('spark',p.clone(),1.1,hit.normal)
  if(obj.kind==='bridge')return bridgeShot(arena,hit,'cut',dir)
  if(obj.kind==='boat')return boatShot(arena,hit,'cut',dir)
  if(obj.kind==='structure')return arena.structures?.shot(hit,onSteel(obj),dir)
  if (obj.military) return onArmor(arena,obj,p,dir)
  if (hit.fitting && arena.indoors.strike(hit,dir,1.6)) return
  if (obj.kind==='tower') {
    const tiles=hit.tile?.alive?[]:fracture(obj,p,4.6,dir)
    arena.exactHit(hit,tiles)
    // An upgraded beam goes on into the bays behind it.
    for(let i=arena.perks?.cutter??1;i>1&&tiles.length;i--)tiles.push(...fracture(obj,p,4.6,dir))
    if(arena.perks?.sweep&&tiles.length)tiles.push(...sweep(arena,obj,tiles[0],hit,dir))
    arena.wound(obj,tiles,p,'cut')
  } else if (obj.kind==='falling') {
    obj.damage?.(p,2.6,dir)
  } else if (obj.kind==='section') {
    obj.unpaid=!!arena.unpaid
    arena.split(obj,p,hit.normal)
  } else if (obj.kind!=='ground' && obj.kind!=='ruin' && obj.kind!=='bridge') {
    arena.activate(obj)
    if (obj.vehicle) {
      arena.damageVehicle(obj,p,hit.normal,.29)
      arena.ignite(obj,.08)
    } else if (!obj.hit) {
      arena.award(p,60)
      obj.hit = true
    }
    const impulse=dir.clone().addScaledVector(UP,.31).normalize()
    // Repeated upward beam ticks must not levitate a dead aircraft.
    const power=obj.lostLift!==undefined?.67:Math.min(9,obj.mass*19)
    arena.kick(obj,impulse.multiplyScalar(power),p)
  }
}

// A beam may clip a projecting column or roof mast without intersecting
// any tile centre. Route that contact to its exact owner when available.
export function exactHit(arena,hit,tiles){
  if(breaks(hit.fitting))return
  if(hit.tile?.alive){
    if(breakTile(hit.row,hit.tile))tiles.push(hit.tile)
  } else if(!tiles.length) {
    const top=nearestTile(hit.obj,hit.p)
    if(top && breakTile(top.row,top.tile))tiles.push(top.tile)
  }
}

export function advanceWells(arena,dt){
  const strong=arena.perks?.well??1,near=(32*strong)**2,far=(37*strong)**2
  for (let i=arena.wells.length-1;i>=0;i--) {
    const well = arena.wells[i]
    const p=well.p
    well.age+=dt
    if (well.age>=well.life) {
      arena.blast(p,21*strong)
      arena.wells.splice(i,1)
      continue
    }
    if (well.age>=well.nextPulse) {
      well.pulseAt=well.age
      well.nextPulse+=.44
      arena.emit('wellPulse',p.clone(),well.nextPulse>=well.life?2:1)
      const r = (9 + 12*well.age/well.life)*strong
      bridgeBlast(arena,p,r,null,true)
      arena.structures?.pull(p,r)
      for (const b of arena.city.towers) {
        const removed = fracture(b,p,r)
        if (removed.length) arena.wound(b,removed,p,'pull')
      }
      for (const a of arena.objects) {
        if (a.military || a===arena.held || a.active || a.p.distanceToSquared(p)>near) continue
        arena.activate(a)
        a.body.setAngvel(arena.scatter(2.4),true)
      }
    }
    const tightening = clamp((well.life-well.age)*2.2,0,1)
    graspUnits(arena,well,strong,dt)
    for (const a of arena.active) {
      if (a.military&&!adrift(arena,a,well) || a===arena.held || a.p.distanceToSquared(p)>far) continue
      const offset = p.clone().sub(a.p)
      const distance = offset.length()
      offset.normalize()
      const tangent = vec(-offset.z,.035,offset.x).normalize()
      const target = offset.multiplyScalar(clamp((distance-4.1*tightening)*4,-16,38*strong))
      target.addScaledVector(tangent,14*tightening)
      target.y += 3
      const velocity = toVec(a.body.linvel()).lerp(target,1-Math.exp(-7*dt))
      a.body.setLinvel(velocity,true)
      a.unpaid=false
      remember(arena,a)
    }
    if(arena.crowd)liftPeople(arena.crowd,p,tightening,dt)
  }
}

export function blast(arena,p,radius,dir=null,hit=null,source=null,projectile=null){
  const reach=radius*.83,strength=Math.min(16,6+radius*.53)
  arena.crowd?.impact?.(p,reach,strength,source)
  arena.emit('blast',p.clone(),radius,dir)
  const center = dir ? p.clone().addScaledVector(dir,radius*.32) : p
  arena.shock(p,radius*1.72,1,source)
  bridgeBlast(arena,p,radius,hit,false,source)
  boatBlast(arena,p,radius,hit,projectile)
  arena.structures?.blast(p,radius,1,source,hit)
  const firstResidentID=arena.crowd?.id
  arena.openingImpact={p,radius:reach}
  for (const b of arena.city.towers) {
    const tiles = fracture(b,center,radius)
    let roof
    if(hit?.obj===b){
      arena.exactHit(hit,tiles)
      if(projectile?.kind==='meteor'||projectile?.kind==='impulse'&&hit.roof){
        roof=roofStrike(b,hit,radius,dir,tiles)
      }
    }
    if (tiles.length) arena.wound(b,tiles,roof?.foot??p,'blast')
    if(roof)ejectRoof(arena,b,roof,projectile.first)
  }
  arena.openingImpact=null
  arena.indoors?.blast(center,radius)
  if(hit?.obj.kind==='section' && hit.obj.body){
    hit.obj.unpaid=!!arena.unpaid
    arena.split(hit.obj,p,hit.normal)
  }
  for (const fall of arena.falling.slice()) {
    // Fracture measures each bay from the original detonation. Only
    // the angular impulse needs a separate distance falloff.
    const exposure=blastExposure(fall,p,radius)
    if(exposure>0 && fall.damage?.(p,radius) && !fall.hanging)fall.spin+=.08*exposure
  }
  arena.rebuild()
  shaken(arena,p,radius)
  // Test only newly exposed residents, once. Intact walls, surviving
  // floors and solid debris still screen them after the opening forms.
  if(arena.crowd?.id>firstResidentID)arena.crowd.impact?.(p,reach,strength,source,firstResidentID)
  // The hole is open now, and what lies in it may burn.
  arena.blaze?.blasted(p,radius,hit,source,projectile)
}

export function shock(arena,p,reach,strength,source=null){
  if(arena.city.stacks)openStacks(arena,p,reach)
  let horns=0
  const affected=[]
  for (const obj of arena.objects) {
    if(obj===arena.held||obj===source)continue
    const d2=obj.p.distanceToSquared(p)
    if(obj.vehicle&&!obj.active&&obj.speed&&d2<(reach+31)**2){
      if(horns<2 && !(obj.panicUntil>arena.time)){
        arena.emit('horn',obj.p.clone(),1,null,obj)
        horns++
      }
      obj.panicUntil=arena.time+arena.range(3.6,6.2)
      // What a driver runs into in his fright is on whoever frightened him.
      obj.unpaid=!!arena.unpaid
    }
    if(d2>(reach+Math.max(obj.s.x,obj.s.y,obj.s.z)*.5)**2)continue
    const distance=Math.sqrt(d2)
    const dir=distance>.001 ? obj.p.clone().sub(p).normalize() : UP.clone()
    const depth=halfExtent(obj.s,obj.q,dir)
    const travel=Math.max(0,distance-depth*.63)
    if(travel>=reach)continue
    let amount=(1-travel/reach)*strength
    // A wall that intercepts the pressure front shields the object.
    if(travel>1.2) {
      const obstruction=arena.physics.ray(p.clone().addScaledVector(dir,.18),dir,travel-.2,source)
      if(obstruction && obstruction.obj!==obj){
        amount*=obstruction.obj.kind==='tower'?.15:.69
      }
    }
    affected.push({obj,amount,dir,depth})
  }
  // Complete line-of-sight queries before moving or removing colliders.
  for(const {obj,amount,dir,depth} of affected){
    if(!obj.collider)continue
    if(obj.military){
      arena.response?.damage(obj,p,amount*130,dir)
      continue
    }
    if(amount<.075 || (!obj.active&&amount<.17))continue
    arena.activate(obj)
    // Pressure falls continuously to zero at the wavefront. Apply the
    // force off-centre so the body pitches about its actual mass centre.
    const speed=Math.min(51,34*Math.pow(amount,1.4)*Math.pow(1.5/obj.mass,.31))*(obj.crushed?.27:1)
    const face=obj.p.clone().addScaledVector(dir,-depth*.62)
    face.y-=Math.min(obj.s.y*.22,.68)
    // A body that is already rising gets a sideways push, not another lift.
    const rising=obj.active?clamp(obj.body.linvel().y/7,0,1):0
    const push=dir.clone().setY(dir.y>0?dir.y*(1-rising):dir.y).addScaledVector(UP,(.32+amount*.24)*(1-rising)).normalize()
    // One car blowing up beside another shoves it. Stacked cars and trees in
    // a collapse would otherwise fire each other over the rooftops.
    if(source?.vehicle)push.y=Math.min(push.y,carLift/Math.max(speed,carLift))
    arena.kick(obj,push.multiplyScalar(speed*obj.mass),face)
    if(obj.vehicle){
      const damage=amount*(obj.kind==='tanker'?1.93:1.55)
      arena.damageVehicle(obj,face,dir,damage)
      if(!obj.hit && !obj.wrecked)arena.award(obj.p,150)
    } else if(!obj.rubble && !obj.hit)arena.award(obj.p,60)
    obj.hit=true
  }
}
