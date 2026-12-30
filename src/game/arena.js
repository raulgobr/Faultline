import { vec, ID, H, TAU, UP, TOOLS, MAT, clamp, seeded, toVec } from './common.js'
import {inWorld,onLand,WATER,waterPoint} from './world.js'
import {Craters} from './craters.js'
import {advanceMelee} from './melee.js'
import {resolveContact} from './outcomes.js'
import { district } from './district.js'
import { Physics, gravity, halfExtent, stepSize, massOf } from './physics.js'
import { Score } from './score.js'
import { GuidedCars } from './guided-cars.js'
import { DriverAlarm } from './driver-alarm.js'
import { advanceTraffic, traffic, updateSignals, crumple, detachPanels, TrafficGrid, crashSeverity } from './traffic.js'
import {
  breakTile, nearestTile, fracture, detachUnsupported, weakestJoint, pruneRoof, shear,
  chipSection, blastExposure, topple, fallImpact, braceImpact, pointVelocity, fragments, scrapeSections
} from './structure.js'
import { debrisParts, scars, tornRoof, wreckage } from './wreckage.js'
import { crushGroup } from './crush.js'
import { retireRubble } from './masonry.js'
import { shedRoof } from './roof-support.js'
import { roofStrike,ejectRoof } from './meteor-roof.js'
import { rubbleImpact } from './rubble-impact.js'
import { ram, follow, RAM_SPEED } from './held-impact.js'
import { liftPeople } from './crowd-lift.js'
import { bridgeShot,bridgeBlast,bridgeImpact } from './bridge-damage.js'
import { advanceBridges,settleBridges } from './bridge-collapse.js'
import {advanceDriver,driverImpact,retireDriver} from './drivers.js'
import { exposeOffices } from './interior.js'
import { fireRound, advanceRound, coolBarrel } from './autocannon.js'
import { launchVector, leadPath, markStrike } from './sighting.js'
import { advanceHazards } from './hazards.js'
import { releaseDispatch } from './dispatch.js'
import { deposit, settleRuins, releaseRuins, catchRoof } from './ruins.js'

const IMPULSE_RADIUS = 9.65
const MAX_RUBBLE = 195
const maxReach = 420

// Keep the event audible to the crowd. The visible spray depends on the
// perimeter and the material actually exposed by the fracture.
function breakMix(tiles,b){
  let outside=0
  for(const tile of tiles)if(tile.wall)outside++
  const cladding=b.residential?.28:b.style===2||b.style===4?.42:.92
  return {glazing:cladding*Math.sqrt(outside/Math.max(1,tiles.length)),brick:b.residential}
}

// Simulation runs on the fixed physics clock. The real-time score timer is
// independent, so engaging slow time never gives extra time in Time Attack.
export class Arena {
  // `deferred` leaves the collision shapes to a caller of `colliders()`.
  constructor(mode='free', emit=()=>{}, deferred=false) {
    // Drivers hear the same events as the crowd and the loudspeakers.
    this.emit = (kind,p,size,dir,obj)=>{
      this.alarm?.hear(kind,p,size)
      emit(kind,p,size,dir,obj)
    }
    this.random = seeded(0x24ad7)
    this.time = 0
    this.score = new Score(mode)
    this.physics = new Physics()
    this.city = district()
    this.bridges=this.city.bridges
    this.cars = traffic(this.city)
    this.trafficGrid = new TrafficGrid(car=>this.activate(car))
    this.alarm = this.trafficGrid.alarm = new DriverAlarm(this)
    this.objects = [...this.city.props, ...this.cars]
    this.lamps = this.city.props.filter(a=>a.kind==='lamp')
    updateSignals(this.lamps,0)
    this.active = new Set()
    this.unitImpacts = new WeakMap()
    this.rubble = new Set()
    this.ruins = []
    this.ruinRevision = 0
    this.ruinOwners = new Set()
    this.settling = new Set()
    this.falling = []
    this.revision = 0
    this.changed = new Set()
    this.projectiles = []
    this.salvos = 0
    this.strikes = []
    this.wells = []
    this.meteors = []
    this.beam = this.held = null
    this.heat = this.overheat = 0
    this.cutDelay = 0
    this.cooldowns = TOOLS.map(()=>0)
    this.waitForRelease = false
    this.craters=new Craters(this)
    if(!deferred)this.setupColliders()
  }

  setupColliders() { for(const _ of this.colliders()); }

  // Yields between buildings and vehicles, so a menu can stay responsive.
  *colliders() {
    const ph = this.physics
    if(this.city.expanded)ph.expandHarbor()
    const ground = {kind:'ground'}
    for (const a of this.city.fixed) {
      // Raised walkways and the low plinth in the open plaza.
      if (a.mat===MAT.PAVING || (a.mat===MAT.CONCRETE && a.s.x>=1 && a.p.y>.25 && a.p.y<1 && a.s.z>1)) {
        this.craters.mount(a,ground)
      }
    }
    for (const b of this.city.towers) {
      b.kind = 'tower'
      ph.rebuild(b)
      yield
    }
    let count=0
    for (const a of this.city.props) { ph.mount(a); if(++count%64===0)yield }
    for (const car of this.cars) { ph.attach(car,true); if(++count%64===0)yield }
    ph.guides=new GuidedCars(ph,this.cars)
    if(this.city.expanded)for(const b of this.bridges)for(const u of b.units)ph.mountBridge(u)
    ph.sync()
  }

  range(min,max) { return min + this.random()*(max-min) }
  scatter(size) {
    return vec(this.range(-1,1),this.range(-1,1),this.range(-1,1)).setLength(size)
  }

  award(p,points,category,chain) {
    if(this.unpaid)return
    const before = this.score.total
    this.score.add(points,category,chain)
    if (this.score.total>before) this.emit('hit',p.clone(),this.score.total-before)
  }

  // Pull the closest visible piece loose. A grab may pick up a single
  // window bay, a free rigid body or an intact roadside object.
  grab(origin,dir) {
    if (this.held) {
      const obj = this.held
      const launch = launchVector(this,origin,dir)
      this.held = null
      this.physics.hold(obj,false)
      const current = toVec(obj.body.linvel())
      const momentum = launch.sub(current)
      obj.body.applyImpulse(momentum.multiplyScalar(obj.mass),true)
      const spin = this.scatter(2.9/Math.sqrt(1+obj.mass*.43))
      obj.body.setAngvel(spin.addScaledVector(obj.body.angvel(),.36),true)
      obj.thrown = 3.35
      this.emit('throw',obj.p.clone(),1,dir)
      return true
    }
    const hit = this.physics.ray(origin,dir,175,null,true)
    if (!hit) return false
    let obj = hit.obj
    if (obj.kind==='tower') {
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
      this.wound(obj,[tile],hit.p,'grab')
      this.rebuild()
      // Lift the torn piece out of its frame before enabling collision. A
      // full-width panel otherwise starts embedded in its jagged neighbours.
      const out=hit.normal.lengthSq()>.1?hit.normal:dir.clone().negate()
      const p=plate.p.clone().addScaledVector(out,Math.min(1.75,origin.distanceTo(hit.p)*.55))
      obj = this.piece({...plate,p},vec(),true)
    } else if (obj.military || obj.kind==='bridge' || obj.kind==='ground' || obj.kind==='ruin' || obj.kind==='falling' || obj.kind==='section') {
      return false
    } else {
      this.activate(obj)
    }
    this.held = obj
    obj.thrown = 0
    obj.grip = null
    obj.unpaid = false
    this.physics.hold(obj,true)
    obj.body.setAngvel(this.scatter(.6),true)
    this.emit('grab',obj.p.clone(),1)
    return true
  }

  // The viewer keeps full speed in slow motion. `pace` is how much faster than
  // the city that is, and the grip has to keep up with it.
  hold(origin,dir,dt=stepSize,pace=1) {
    const a=this.held
    const radius=halfExtent(a.s,a.q,dir)
    const dist=Math.max(a.s.x,a.s.y,a.s.z)*.5+5
    const rush=follow(a,origin,dir,dt*pace)
    // The grip draws an object back from a wall. Rushing at the wall drives
    // the object into it instead.
    const hit=rush<RAM_SPEED && this.physics.ray(origin,dir,dist+radius,a,true)
    const reach=hit ? clamp(hit.dist-radius-.28,radius+.8,dist) : dist
    const desired=origin.clone().addScaledVector(dir,reach)
    desired.y+=.22+.085*Math.sin(3.2*this.time)
    desired.y=Math.max(desired.y,this.streetHeight(desired)+halfExtent(a.s,a.q,UP)+.16)
    // A damped, force-limited servo preserves a sense of inertia. Heavier
    // targets lag the reticle, and solid walls still arrest the actual body.
    const response=1-Math.exp(-dt*pace*23/Math.sqrt(1+a.mass*.14))
    const v=desired.sub(a.p).multiplyScalar(9*pace).clampLength(0,112*pace)
    const delta=v.sub(a.body.linvel()).multiplyScalar(response).clampLength(0,1290*dt*pace*pace)
    a.body.applyImpulse(delta.multiplyScalar(a.mass),true)
    a.body.setAngvel(toVec(a.body.angvel()).lerp(vec(.035,.31,.025),response),true)
  }

  trigger(origin,dir,weapon,fire,dt=stepSize) {
    this.beam = null
    if(this.response?.hidden){
      this.melee=null
      this.waitForRelease=false
      return
    }
    if(this.melee||TOOLS[weapon]?.reach)advanceMelee(this,origin,dir,weapon,fire&&!this.waitForRelease,dt)
    if (!fire) {
      this.waitForRelease = false
      // A fresh tap still has to wait for the previous cutter pulse.
      return
    }
    if (this.waitForRelease) return
    if (this.held) {
      this.grab(origin,dir)
      this.waitForRelease = true
      return
    }
    if (TOOLS[weapon]?.reach||this.cooldowns[weapon]>0) return
    if (weapon===4) {
      if (!this.overheat) fireRound(this,origin,dir)
      return
    }
    this.cooldowns[weapon] = TOOLS[weapon].cooldown
    if (weapon===0) {
      this.projectiles.push({kind:'impulse', p:origin.clone(), v:dir.clone().multiplyScalar(156), life:2.7})
      this.emit('shoot',origin.clone(),1,dir)
      return
    }
    const hit = this.physics.ray(origin,dir,maxReach,null,true)
    const surface=waterPoint(origin,dir,hit?.dist??maxReach)
    if (weapon===1) {
      const contact=this.crowd?.personRay?.(origin,dir,hit?.dist??maxReach)
      this.beam = contact?.p || surface || hit?.p || origin.clone().addScaledVector(dir,maxReach)
      if ((contact||hit||surface) && this.cutDelay<=0) {
        this.cutDelay = .066
        this.response?.event('cutterPulse',origin,1)
        if(contact){
          resolveContact(this.crowd,contact,dir,1.45,'cutter')
          this.emit('contact',contact.p)
        }
        else if(surface)this.emit('splash',surface,.57)
        else this.cut(hit,dir)
      }
      return
    }
    const target = surface||hit?.p || origin.clone().addScaledVector(dir,63)
    if (weapon===2) {
      if (hit&&!surface) target.addScaledVector(hit.normal,3.8)
      target.y = Math.max(6,target.y)
      this.wells.push({p:target,age:0,life:3.24,nextPulse:0})
      this.emit('well',target.clone(),5)
    } else if (weapon===3) {
      // Falling projectiles are real swept trajectories. A roof or another
      // collapsing building may intercept a meteor before its marked point.
      if (!hit&&!surface) target.y = 0
      // Vary the spread around the marked point. Only the leading rock
      // is aimed precisely, so repeat barrages don't draw a five-petal rim.
      const street=target.y<3&&onLand(target.x,target.z)
      const bearing=street?(this.salvos||0)*2.39996+target.x*.063+target.z*.031:0
      for (let i=0;i<6;i++) {
        const a = bearing+i*TAU/5+(i&&street?this.range(-.42,.42):0), r = i ? this.range(street?6.6:8,16) : 0
        const destination = target.clone().add(vec(Math.cos(a)*r,0,Math.sin(a)*r))
        this.meteors.push({destination,at:this.time+i*.22,first:i===0})
      }
      this.emit('meteor',target.clone(),14)
    }
  }

  advanceShots(dt) {
    coolBarrel(this,dt)
    while(this.strikes.length&&this.time-this.strikes[0].time>.36)this.strikes.shift()
    while (this.meteors.length && this.meteors[0].at<=this.time) {
      const {destination,first} = this.meteors.shift()
      if(first){
        this.projectiles.push(leadPath(destination,this.salvos++))
        continue
      }
      const v = vec(this.range(-.23,-.12),-1,this.range(-.23,.04)).normalize().multiplyScalar(148)
      const start = destination.clone().addScaledVector(v,-this.range(.94,1.14))
      this.projectiles.push({kind:'meteor',p:start,v,life:3.3,first})
    }
    for (let j=this.projectiles.length-1;j>=0;j--) {
      const shot = this.projectiles[j]
      if(shot.kind==='auto'){
        if(!advanceRound(this,shot,dt))this.projectiles.splice(j,1)
        continue
      }
      const dir = shot.v.clone().normalize()
      const reach=shot.v.length()*dt+.015
      const hit = this.physics.ray(shot.p,dir,reach,null,true)
      const surface=waterPoint(shot.p,dir,hit?.dist??reach)
      const contact=shot.kind==='impulse'&&this.crowd?.personRay?.(shot.p,dir,hit?.dist??reach)
      shot.life -= dt
      if (contact) {
        markStrike(this,contact.p,{person:true})
        resolveContact(this.crowd,contact,dir,9.5,'impulse')
        this.emit('contact',contact.p)
        this.blast(contact.p,IMPULSE_RADIUS,dir)
      } else if (surface) {
        const r=shot.kind==='impulse'?5.4:shot.first?12:9
        this.emit('splash',surface,r)
        this.shock(surface,r*.85,.45)
        bridgeBlast(this,surface,r*.82)
      } else if (hit) {
        if(shot.kind==='impulse'||shot.first)markStrike(this,hit.p,hit.obj)
        const radius = shot.kind==='impulse' ? IMPULSE_RADIUS : shot.first ? 17 : 13
        this.blast(hit.p,radius,dir,hit,null,shot)
        if(shot.kind==='meteor'&&this.craters&&hit.obj?.kind!=='bridge'&&onLand(hit.p.x,hit.p.z)){
          // A parked car or a loose fragment can be the first object
          // touched on the street. Let a near-ground impact reach the
          // floor beneath it without drilling through an intervening roof.
          const ground=this.craters.heightAt(hit.p.x,hit.p.z)??0
          if(hit.obj.kind==='ground'||hit.p.y-ground<2.6&&hit.obj.kind!=='tower'){
            const bowl=this.craters.hit(hit.p,radius,shot.first)
            if(bowl)this.excavate(bowl,hit.p)
          }
        }
      } else {
        shot.p.addScaledVector(shot.v,dt)
        if (shot.life>0 && shot.p.y> -17) continue
      }
      this.projectiles.splice(j,1)
    }
  }

  streetHeight(p){
    return this.craters?.heightAt(p.x,p.z)??0
  }

  excavate(bowl,point){
    const r=bowl.radius+2
    for(const obj of this.objects){
      if(obj.military||obj.p.y>8||(obj.p.x-bowl.x)**2+(obj.p.z-bowl.z)**2>r*r)continue
      if(this.streetHeight(obj.p)>=-.16)continue
      if(obj.active)obj.body?.wakeUp()
      else this.activate(obj)
    }
    this.emit('excavate',point.clone(),bowl.radius,UP)
  }

  cut(hit,dir) {
    const {p,obj}=hit
    this.emit('spark',p.clone(),1.1,hit.normal)
    if(obj.kind==='bridge')return bridgeShot(this,hit,'cut',dir)
    if (obj.military) {
      this.response?.damage(obj,p,30,dir)
      return
    }
    if (obj.kind==='tower') {
      const tiles=hit.tile?.alive?[]:fracture(obj,p,4.6,dir)
      this.exactHit(hit,tiles)
      this.wound(obj,tiles,p,'cut')
    } else if (obj.kind==='falling') {
      obj.damage?.(p,2.6,dir)
    } else if (obj.kind==='section') {
      this.split(obj,p,hit.normal)
    } else if (obj.kind!=='ground' && obj.kind!=='ruin' && obj.kind!=='bridge') {
      this.activate(obj)
      if (obj.vehicle) {
        this.damageVehicle(obj,p,hit.normal,.29)
        this.ignite(obj,.08)
      } else if (!obj.hit) {
        this.award(p,60)
        obj.hit = true
      }
      const impulse=dir.clone().addScaledVector(UP,.31).normalize()
      // Repeated upward beam ticks must not levitate a dead aircraft.
      const power=obj.lostLift!==undefined?.67:Math.min(9,obj.mass*19)
      this.kick(obj,impulse.multiplyScalar(power),p)
    }
  }

  // A beam may clip a projecting column or roof mast without intersecting
  // any tile centre. Route that contact to its exact owner when available.
  exactHit(hit,tiles) {
    if(hit.tile?.alive){
      if(breakTile(hit.row,hit.tile))tiles.push(hit.tile)
    } else if(!tiles.length) {
      const top=nearestTile(hit.obj,hit.p)
      if(top && breakTile(top.row,top.tile))tiles.push(top.tile)
    }
  }

  advanceWells(dt) {
    for (let i=this.wells.length-1;i>=0;i--) {
      const well = this.wells[i]
      const p=well.p
      well.age+=dt
      if (well.age>=well.life) {
        this.blast(p,21)
        this.wells.splice(i,1)
        continue
      }
      if (well.age>=well.nextPulse) {
        well.pulseAt=well.age
        well.nextPulse+=.44
        this.emit('wellPulse',p.clone(),well.nextPulse>=well.life?2:1)
        const r = 9 + 12*well.age/well.life
        bridgeBlast(this,p,r,null,true)
        for (const b of this.city.towers) {
          const removed = fracture(b,p,r)
          if (removed.length) this.wound(b,removed,p,'pull')
        }
        for (const a of this.objects) {
          if (a.military || a===this.held || a.active || a.p.distanceToSquared(p)>32*32) continue
          this.activate(a)
          a.body.setAngvel(this.scatter(2.4),true)
        }
      }
      const tightening = clamp((well.life-well.age)*2.2,0,1)
      for (const a of this.active) {
        if (a.military || a===this.held || a.p.distanceToSquared(p)>37*37) continue
        const offset = p.clone().sub(a.p)
        const distance = offset.length()
        offset.normalize()
        const tangent = vec(-offset.z,.035,offset.x).normalize()
        const target = offset.multiplyScalar(clamp((distance-4.1*tightening)*4,-16,38))
        target.addScaledVector(tangent,14*tightening)
        target.y += 3
        const velocity = toVec(a.body.linvel()).lerp(target,1-Math.exp(-7*dt))
        a.body.setLinvel(velocity,true)
      }
      if(this.crowd)liftPeople(this.crowd,p,tightening,dt)
    }
  }

  blast(p,radius,dir=null,hit=null,source=null,projectile=null) {
    const reach=radius*.83,strength=Math.min(16,6+radius*.53)
    this.crowd?.impact?.(p,reach,strength,source)
    this.emit('blast',p.clone(),radius,dir)
    const center = dir ? p.clone().addScaledVector(dir,radius*.32) : p
    this.shock(p,radius*1.72,1,source)
    bridgeBlast(this,p,radius,hit)
    const firstResidentID=this.crowd?.id
    this.openingImpact={p,radius:reach}
    for (const b of this.city.towers) {
      const tiles = fracture(b,center,radius)
      let roof
      if(hit?.obj===b){
        this.exactHit(hit,tiles)
        if(projectile?.kind==='meteor'||projectile?.kind==='impulse'&&hit.roof){
          roof=roofStrike(b,hit,radius,dir,tiles)
        }
      }
      if (tiles.length) this.wound(b,tiles,roof?.foot??p,'blast')
      if(roof)ejectRoof(this,b,roof,projectile.first)
    }
    this.openingImpact=null
    if(hit?.obj.kind==='section' && hit.obj.body)this.split(hit.obj,p,hit.normal)
    for (const fall of this.falling.slice()) {
      // Fracture measures each bay from the original detonation. Only
      // the angular impulse needs a separate distance falloff.
      const exposure=blastExposure(fall,p,radius)
      if(exposure>0 && fall.damage?.(p,radius) && !fall.hanging)fall.spin+=.08*exposure
    }
    this.rebuild()
    // Test only newly exposed residents, once. Intact walls, surviving
    // floors and solid debris still screen them after the opening forms.
    if(this.crowd?.id>firstResidentID)this.crowd.impact?.(p,reach,strength,source,firstResidentID)
  }

  kick(obj,impulse,point) {
    obj.body.applyImpulseAtPoint(impulse,point,true)
    // Thin sheets have very little inertia about one axis. Limit rotation
    // to what the solver can resolve in a single fixed step.
    const spin=toVec(obj.body.angvel())
    const cap=Math.min(22,28/Math.sqrt(Math.max(obj.s.x,obj.s.y,obj.s.z)))
    if(spin.lengthSq()>cap*cap)obj.body.setAngvel(spin.setLength(cap),true)
  }

  shock(p,reach,strength,source=null) {
    let horns=0
    const affected=[]
    for (const obj of this.objects) {
      if(obj===this.held||obj===source)continue
      const d2=obj.p.distanceToSquared(p)
      if(obj.vehicle&&!obj.active&&obj.speed&&d2<(reach+31)**2){
        if(horns<2 && !(obj.panicUntil>this.time)){
          this.emit('horn',obj.p.clone(),1,null,obj)
          horns++
        }
        obj.panicUntil=this.time+this.range(3.6,6.2)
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
        const obstruction=this.physics.ray(p.clone().addScaledVector(dir,.18),dir,travel-.2,source)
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
        this.response?.damage(obj,p,amount*130,dir)
        continue
      }
      if(amount<.075 || (!obj.active&&amount<.17))continue
      this.activate(obj)
      // Pressure falls continuously to zero at the wavefront. Apply the
      // force off-centre so the body pitches about its actual mass centre.
      const speed=Math.min(51,34*Math.pow(amount,1.4)*Math.pow(1.5/obj.mass,.31))*(obj.crushed?.27:1)
      const face=obj.p.clone().addScaledVector(dir,-depth*.62)
      face.y-=Math.min(obj.s.y*.22,.68)
      const push=dir.clone().addScaledVector(UP,.32+amount*.24).normalize()
      this.kick(obj,push.multiplyScalar(speed*obj.mass),face)
      if(obj.vehicle){
        const damage=amount*(obj.kind==='tanker'?1.93:1.55)
        this.damageVehicle(obj,face,dir,damage)
        if(!obj.hit && !obj.wrecked)this.award(obj.p,150)
      } else if(!obj.rubble && !obj.hit)this.award(obj.p,60)
      obj.hit=true
    }
  }

  // Carry disconnected islands as local slabs in the existing rigid-body
  // budget. The same sampler used by a major crash assigns their volume
  // to a bounded number of pieces, preserving the holes in the parent.
  dropIslands(b,islands,chain,span=null){
    // Isolated single bays already enter the ordinary plate debris path.
    // Only multi-bay assemblies need dedicated section bodies.
    if(!islands.some(g=>g.length>1))return 0
    const source=span||{tower:b,center:vec(),p:vec(),q:ID,chain}
    const count=islands.reduce((n,group)=>n+group.length,0)
    const batches=islands.slice(0,4)
    // At most four load groups (12 dynamic slabs) per fracture.
    for(let i=4;i<islands.length;i++)batches[i%4].push(...islands[i])
    for(let i=0;i<batches.length;i++){
      const group={tiles:batches[i],roof:[]}
      for(const obj of crushGroup(source,group,i)){
        const v=span?pointVelocity(span,obj.p):vec()
        obj.crushed=true
        obj.spawned=this.time
        obj.armAt=this.time+.026
        const drop=Math.max(0,obj.p.y-this.streetHeight(obj.p))
        obj.breakAt=this.time+(v.y+Math.sqrt(v.y*v.y+2*gravity*drop))/gravity+.4
        this.addRubble(obj,v,false)
        if(span)obj.body.setAngvel(span.axis.clone().multiplyScalar(span.spin),true)
      }
    }
    return count
  }

  wound(b,tiles,p,source,chain,isolated) {
    if (!tiles.length) return
    isolated??=detachUnsupported(b,tiles)
    scars(b,tiles)
    for (const furniture of exposeOffices(b,tiles)) this.addRubble(furniture,vec(),false)
    const fittings=pruneRoof(b,b.rows.at(-1))
    const outward = vec(p.x-b.x,.6,p.z-b.z).normalize()
    const size = Math.min(7,Math.sqrt(tiles.length)*1.2)
    this.emit('shatter',p.clone(),size,outward,breakMix(tiles,b))
    this.crowd?.uncover?.(b,tiles)
    this.award(p,tiles.reduce((v,t)=>v+(t.wall?125:75),0),'structure')
    const joint = weakestJoint(b)
    if (joint) {
      const at = Math.min(b.failure?.at ?? Infinity,this.time+joint.delay)
      if (!b.failure) {
        const floors = b.rows.length-joint.row.f
        this.emit('creak',p.clone(),Math.min(9,floors),joint.dir)
        this.emit('dust',p.clone(),size*.7,outward)
      }
      // The first failing strike owns delayed shears, even when a later
      // impact accelerates the collapse or hits a different storey.
      chain=b.failure?.chain??chain??this.score.beginChain()
      b.failure = {joint,source:p.clone(),at,chain}
    } else if (isolated.length && b.failure) {
      // The released corner can unload a marginal joint during its
      // warning. The delayed shear no longer has a failing support.
      b.failure = null
    }
    shedRoof(this,b,fittings,null,chain)
    this.changed.add(b)
    const direct=tiles.length-this.dropIslands(b,isolated,chain)
    if (source==='grab') return
    const count = Math.min(direct,source==='cut'?3:source==='pull'?10:15)
    for (let i=0;i<count;i++) {
      const tile = tiles[Math.floor((i+this.random())*direct/count)]
      const plate = tile.parts.find(part=>!part.detail) || tile.slab
      const dir = plate.p.clone().sub(p)
      if (source==='pull') dir.negate()
      dir.normalize().add(this.scatter(.52))
      dir.y+=.23
      const piece = this.piece(plate,dir.multiplyScalar(this.range(4,source==='blast'?22:10)))
      piece.originTower=b
      piece.chain=chain
      // Fragments leave the fractured joint in contact with its neighbours.
      // Ignore separation impulses until they have cleared their own bay.
      piece.breakUntil = this.time+.45
    }
  }

  rebuild() {
    if (!this.changed.size) return
    for (const b of this.changed) this.physics.rebuild(b)
    releaseRuins(this)
    this.changed.clear()
    this.revision++
  }

  collapse(b) {
    const {joint,source,chain=this.score.beginChain()} = b.failure
    b.failure = null
    // Brick tenements have a local masonry finish above their underlying
    // curtain wall style. Save its colour before the source rows detach.
    if(b.residential)b.rubbleColor??=b.rows[0].tiles[0].parts.find(a=>a.mat>=MAT.FACADE&&a.mat<MAT.ROOF)?.color
    const chunk = shear(b,joint,source)
    this.crowd?.occupants?.detach(b,this.crowd.time)
    chunk.chain=chain
    tornRoof(b,chunk.seam)
    const p = vec(b.x,b.top+H*.5,b.z)
    this.changed.add(b)
    const floors = 1+chunk.layers.length
    // The failed ground-floor joint leaves its own crushed slab, even if
    // every upper storey tips across the road or the last floor is severed.
    if(!b.rows.length)deposit(this,vec(b.x,b.base,b.z),b.w*b.d*.16,b,null,chain)
    this.score.destroy(b,floors,chain)
    this.award(p,2000+floors*620,'collapse',chain)
    this.emit('collapse',p.clone(),b.w*.56,chunk.dir,chunk)
    this.emit('dust',p.clone(),b.w*.48,chunk.dir)
    let spark
    for (const tile of chunk.seam.tiles) {
      if (!tile.alive) continue
      const dir = tile.p.clone().sub(p).normalize()
      const piece = this.piece(tile.parts.find(part=>!part.detail) || tile.slab,
        dir.clone().multiplyScalar(this.range(3,10)).addScaledVector(UP,this.range(-2,3)))
      piece.originTower=b
      piece.chain=chain
      piece.breakUntil = this.time+.45
      if (tile.wall) {
        this.emit('dust',tile.p.clone(),3.4,dir)
        if (!spark && b.rows.at(-1)?.tiles[tile.i*b.nz+tile.j].alive) spark = tile.p.clone()
      }
    }
    if (spark) {
      spark.y = b.top
      this.emit('fire',spark,4)
    }
    if (chunk.parts.length) {
      this.falling.push(chunk)
      this.physics.attach(chunk,true)
      chunk.damage = (at,radius,dir,round=false)=>{
        const islands=[]
        const tiles = chipSection(chunk,at,radius,dir,round,islands)
        if (!tiles.length) return
        const direct=tiles.length-this.dropIslands(b,islands,chain,chunk)
        shedRoof(this,b,chunk.looseRoof,chunk,chain)
        chunk.looseRoof=null
        if (chunk.hulls.length) {
          this.physics.remove(chunk)
          this.physics.attach(chunk,true)
        } else {
          this.crash(chunk,at,null)
        }
        const normal = at.clone().sub(chunk.p).normalize()
        this.emit('shatter',at.clone(),Math.min(radius,7),normal,breakMix(tiles,b))
        this.award(at,tiles.length*75,'structure')
        for (const t of tiles.slice(0,Math.min(5,direct))) {
          const a = t.parts.find(part=>!part.detail) || t.slab
          const p = a.p.clone().sub(chunk.center).applyQuaternion(chunk.q).add(chunk.p)
          const q = chunk.q.clone().multiply(a.q)
          const piece=this.piece({...a,p,q},pointVelocity(chunk,p).add(this.scatter(4)))
          piece.originTower=b
          piece.chain=chain
        }
        return true
      }
    }else shedRoof(this,b,chunk.crown,null,chain)
    // A lower cut can still fail after losing the weight above. Recalculate
    // connectivity because the upper floors may have held a bay in tension.
    const loose = []
    const islands=detachUnsupported(b,loose)
    if (loose.length) this.wound(b,loose,p,'shear',chain,islands)
    const next = weakestJoint(b)
    if (next) b.failure = {joint:next,source,at:this.time+.25+next.delay,chain}
  }

  advanceFalls(dt) {
    for (const b of this.city.towers) {
      if (b.failure && this.time>=b.failure.at) this.collapse(b)
    }
    // Sample all moving structures at the same instant, then resolve each
    // pair once. An earlier section must never hit the other's old pose.
    if(!this.falling.length)return
    const moving=this.falling.slice()
    for (const s of moving) {
      if (!s.body) continue
      const previous = s.hanging
      topple(s,dt)
      if (s.hanging) {
        if(s.sliding){
          s.body.setNextKinematicTranslation(s.p)
          s.body.setNextKinematicRotation(s.q)
          if(s.slip>=(s.nextSlip??.025)){
            const end=s.slipAt
            this.emit('creak',end.clone(),4,s.hanging.normal)
            this.emit('dust',end.clone(),3.4,s.hanging.normal)
            s.nextSlip=s.slip+.22
          }
        }
        continue
      }
      if (previous) {
        this.emit('creak',previous.at.clone(),7,previous.normal)
        this.emit('dust',previous.at.clone(),7,previous.normal)
      }
      s.body.setNextKinematicTranslation(s.p)
      s.body.setNextKinematicRotation(s.q)
      if (s.touchdown && s.foot) {
        s.touchdown = false
        const size = clamp(s.contactSpeed,3,9)
        this.emit('creak',s.foot.at.clone(),size,s.dir)
        this.emit('dust',s.foot.at.clone(),size,UP)
      }
      if (s.age >= (s.nextDust || 0) && !s.free) {
        s.nextDust = s.age+.2
        const local = vec(this.range(-.42,.42)*s.s.x,-s.s.y*.5,this.range(-.42,.42)*s.s.z)
        const p = s.foot ? s.foot.at.clone() : local.applyQuaternion(s.q).add(s.p)
        this.emit('dust',p,4.3,s.dir)
      }
    }
    const handled=moving.length>1?new Set():null
    for(const s of moving){
      if(!s.body||s.hanging)continue
      const impact = fallImpact(s,this.city.towers,this.falling,handled,this.ruins,this.bridges,this.craters)
      if(!impact||impact.scrape)handled?.add(s)
      if (!impact) continue
      const {at,other,normal} = impact
      if(other?.kind==='bridge'){
        if(other.role==='stay'){
          bridgeShot(this,{obj:other,p:at,normal},'cut',normal.clone().negate())
        }else{
          bridgeBlast(this,at,clamp(7+impact.closing*.6,10,19),{obj:other,normal})
          this.crash(s,at,null,normal,impact.closing)
        }
        continue
      }
      if(impact.correction)s.p.y+=impact.correction
      if(impact.scrape){
        scrapeSections(s,impact)
        s.body.setNextKinematicTranslation(s.p)
        if(!other.hanging)other.body.setNextKinematicTranslation(other.p)
        const speed=impact.closing+impact.slide*.26
        if(speed>.45&&this.time>=(s.scrapeAt??0)&&this.time>=(other.scrapeAt??0)){
          s.scrapeAt=other.scrapeAt=this.time+.21
          this.emit('impact',at.clone(),clamp(speed,1.3,5),normal,s)
          this.emit('dust',at.clone(),clamp(speed*.8,1,4.7),normal)
        }
        continue
      }
      const chips = braceImpact(s,impact)
      if (chips) {
        this.emit('impact',at.clone(),11,normal,s)
        this.emit('dust',at.clone(),9,normal)
        this.wound(other,chips,at,'impact',s.chain)
      } else {
        this.crash(s,at,other,normal,impact.closing)
      }
    }
  }

  crash(s,p,neighbor,normal=null,closing=null,carrier=0,sharedImpact=false) {
    const idx = this.falling.indexOf(s)
    if (idx<0) return
    this.falling.splice(idx,1)
    this.physics.remove(s)
    const face = normal || p.clone().sub(s.p).normalize()
    const velocity = pointVelocity(s,p)
    const approach = Math.max(0,-velocity.dot(face))
    const speed = closing??(normal ? Math.max(s.contactSpeed || 0,approach,velocity.length()*.58) : 6)
    // Material crushed immediately at ground contact is no longer airborne.
    const pressed=Math.min(s.materialVolume*.24,s.s.x*s.s.z*.14)
    const pile=neighbor?.kind==='ruin'?neighbor:null
    const airborne=normal&&(p.y<.62||pile)&&pressed>=1&&deposit(this,p,pressed,s.tower,pile,s.chain)
      ?1-pressed/s.materialVolume:1
    if(pile)neighbor=pile.elevated?pile.support.building:null
    const reach = clamp(6+speed*.7+Math.sqrt(s.layers.length)*1.6,10,27)
    // Two moving spans share a single pressure front at their common
    // contact. Each still produces its own fragments and carries its load.
    if(!sharedImpact){
      const layers=s.layers.length+(neighbor?.kind==='falling'?neighbor.layers.length:0)
      const radius=clamp(6+speed*.7+Math.sqrt(layers)*1.6,10,27)
      this.emit('impact',p.clone(),radius,face,s)
      this.emit(p.y<=WATER+.01&&!onLand(p.x,p.z)?'splash':'dust',p.clone(),radius,face)
      this.shock(p,radius*1.12,clamp(speed/23,.18,.84))
    }
    this.emit('shatter',p.clone(),8,face,breakMix(s.layers.flatMap(r=>r.tiles.filter(t=>t.alive)),s.tower))
    if (neighbor?.kind==='falling') {
      // Crush both leading edges towards their common translation. Equal
      // downward velocities carry through a side impact without a rebound.
      const a=s.materialMass||s.liveVolume||1,b=neighbor.materialMass||neighbor.liveVolume||1
      carrier=(a*velocity.dot(face)+b*pointVelocity(neighbor,p).dot(face))/(a+b)
      this.crash(neighbor,p,null,face.clone().negate(),speed,-carrier,true)
    } else if (neighbor) {
      // Impact loads enter the contacted wall, or the roof when an upper
      // block pancakes. A heavy lateral strike can take out a second tower.
      const radius = neighbor===s.tower ? reach*.52 : reach*.79
      const center = p.clone().addScaledVector(face,-radius*.38)
      const tiles = fracture(neighbor,center,radius)
      if (tiles.length) this.wound(neighbor,tiles,p,'impact',s.chain)
    }
    let receiver=neighbor?.kind==='tower'&&face.y>.45?neighbor:null
    for (const [index,group] of fragments(s).entries()) {
      this.fx?.breakSurface?.(group,pointVelocity(s,group.p))
      for (const obj of crushGroup(s,group,index)) {
        obj.masonry.volume*=airborne
        if(receiver){
          catchRoof(this,receiver,p,reach,obj.masonry)
          receiver=null
        }
        const v=pointVelocity(s,obj.p)
        const force=Math.max(0,1-p.distanceTo(obj.p)/reach)
        // Crush out the closing component near the impact and retain the
        // motion of the far end. Pulverisation consumes the impact energy.
        v.addScaledVector(face,Math.max(0,carrier-v.dot(face))*force*.87)
        v.multiplyScalar(.84-force*.23).add(this.scatter(.83+force*1.52))
        v.y=Math.min(v.y,1.15)
        obj.crushed=true
        obj.spawned=this.time
        obj.armAt=this.time+.026
        const flight=(v.y+Math.sqrt(v.y*v.y+2*gravity*Math.max(0,obj.p.y-this.streetHeight(obj.p))))/gravity
        obj.breakAt=this.time+flight+this.range(.2,.7)
        this.addRubble(obj,v,false)
        obj.body.setAngvel(this.scatter(.67+force*1.9).addScaledVector(s.axis,s.spin),true)
      }
    }
    shedRoof(this,s.tower,s.crown,s,s.chain)
  }

  split(obj,point=null,normal=UP) {
    if (!obj.body) return
    const p = obj.p, velocity = toVec(obj.body.linvel()), omega = toVec(obj.body.angvel())
    const at = point || p, face = normal || UP
    const panels = obj.parts.filter(part=>!part.detail&&!part.roofUnit)
    const casing=obj.parts.find(a=>a.roofUnit&&a.mat===MAT.LOUVER)
    const count = Math.min(obj.crushed?2:4,panels.length+(casing?1:0))
    const impulse = clamp((obj.speedBefore || velocity.length())*.28,1.8,9)
    this.remove(obj)
    this.emit('dust',at.clone(),3+impulse,face)
    if (impulse>4) this.emit('shatter',at.clone(),impulse,face,{glazing:panels.some(a=>a.mat===MAT.GLASS)?.52:0})
    const debris=obj.crushed ? {
      kind:'rubble',active:true,rubble:true,crushed:true,p:p.clone(),q:obj.q.clone(),
      s:vec(obj.s.x*.81,obj.parts[0].s.y,obj.s.z*.81),
      parts:[{...obj.parts[0],p:vec(),s:obj.parts[0].s.clone().multiplyScalar(.79)}],
      fractureParts:obj.fractureParts.map(a=>({...a,p:a.p.clone().sub(obj.parts[0].p).multiplyScalar(.72)}))
    } : wreckage(p.clone(),this.random)
    debris.originTower=obj.originTower??obj.masonry?.tower
    debris.chain=obj.chain
    if(obj.masonry){
      // Some contacts occur while the section is still too young to split.
      // Recover a settled lower face here. An airborne break instead passes
      // its load on to the physical wreckage until that reaches the street.
      const bottom=p.clone()
      bottom.y-=halfExtent(obj.s,obj.q,UP)
      const land=point && point.y<.62 ? point : bottom
      const {volume,tower}=obj.masonry
      if(!deposit(this,land,volume,tower,null,obj.chain))debris.masonry=obj.masonry
    }
    const residual=velocity.clone().multiplyScalar(.73).addScaledVector(face,impulse*(obj.crushed?.14:.36))
    this.addRubble(debris,residual,!obj.crushed)
    if(obj.crushed)debris.body.setAngvel(omega.clone().multiplyScalar(.58),true)
    for (let i=0;i<count;i++) {
      const part = i===0&&casing?casing:obj.crushed ? panels[(i+(casing?0:1))%panels.length] :
        panels[Math.floor((i+this.random())*panels.length/count)]
      const arm = part.p.clone().applyQuaternion(obj.q)
      const pos = arm.clone().add(p)
      pos.y = Math.max(this.streetHeight(pos)+.44,pos.y)
      const q = obj.q.clone().multiply(part.q)
      const speed = vec().crossVectors(omega,arm).add(velocity).multiplyScalar(.78)
      speed.add(this.scatter(this.range(.4,impulse))).addScaledVector(face,impulse*.36)
      if(part===casing){
        // The compressor tears off its supporting plate as one machine,
        // including the fan and cover, within the same fragment budget.
        const inv=q.clone().invert().multiply(obj.q)
        const parts=obj.parts.filter(a=>a.roofUnit).map(a=>({...a,
          p:a.p.clone().sub(casing.p).applyQuaternion(inv),q:inv.clone().multiply(a.q)}))
        const s=casing.s.clone()
        const extra=Math.max(...parts.map(a=>a.p.y+(a.s.y-s.y)*.5))
        s.y+=extra
        pos.addScaledVector(UP.clone().applyQuaternion(q),extra*.5)
        for(const a of parts)a.p.y-=extra*.5
        this.addRubble({p:pos,q,s,parts,mass:.42,kind:'rubble',active:true,rubble:true,crushed:true,
          roofSpall:true,originTower:debris.originTower,chain:obj.chain},speed)
        continue
      }
      const piece=this.piece({...part,p:pos,q},speed,i===0 && part.s.length()<6.7 && (!obj.crushed||panels.length>1))
      piece.originTower=debris.originTower
      piece.chain=obj.chain
    }
  }

  piece(part,velocity,whole=false) {
    const s = part.s.clone()
    if (!whole) {
      s.multiplyScalar(this.range(.21,.76))
      s.y = Math.max(.17,s.y)
      s.z = Math.max(.16,s.z)
    }
    const obj = {
      p:part.p.clone(), q:part.q.clone(), s,
      parts:whole ? [{...part,p:vec(),q:ID,s}] : debrisParts({...part,s},this.random),
      rubble:true, active:true, kind:'rubble'
    }
    obj.p.y = Math.max(this.streetHeight(obj.p)+s.y*.5+.03,obj.p.y)
    obj.unpaid = this.unpaid
    this.addRubble(obj,velocity)
    return obj
  }

  addRubble(obj,velocity,spin=true) {
    if(obj.masonry){
      obj.originTower??=obj.masonry.tower
      obj.chain??=obj.masonry.chain
    }
    if(onLand(obj.p.x,obj.p.z))obj.p.y=Math.max(obj.p.y,this.streetHeight(obj.p)+halfExtent(obj.s,obj.q,UP)+.012)
    this.objects.push(obj)
    this.active.add(obj)
    this.rubble.add(obj)
    const body = this.physics.attach(obj)
    body.setLinvel(velocity,true)
    if(spin)body.setAngvel(this.scatter(this.range(1,5)),true)
    // Keep rubble in the streets until the budget is needed for newer impacts.
    if (this.rubble.size>MAX_RUBBLE)retireRubble(this,obj)
  }

  activate(obj) {
    if (obj.active || obj.kind==='ruin' || obj.kind==='bridge') return
    this.physics.awaken(obj)
    if(obj.kind==='lamp')for(const a of obj.parts) {
      if(a.mat===MAT.GLOW){a.mat=MAT.PLAIN;a.color=0x32353a}
    }
    this.active.add(obj)
  }

  remove(obj) {
    if (this.held===obj) this.held=null
    this.physics.remove(obj)
    this.active.delete(obj)
    this.rubble.delete(obj)
    if(obj.vehicle){
      retireDriver(this,obj)
      const car=this.cars.indexOf(obj)
      if(car!==-1)this.cars.splice(car,1)
    }
    const i = this.objects.indexOf(obj)
    if (i>=0) this.objects.splice(i,1)
  }

  ignite(obj,delay) {
    if (obj.wrecked || !obj.body) return
    this.activate(obj)
    obj.fuse=Math.min(obj.fuse??Infinity,this.time+delay)
  }

  damageVehicle(obj,p,normal,severity) {
    if(obj.wrecked || !obj.body || severity<.045)return
    this.activate(obj)
    const amount=Math.min(1-obj.damage,severity)
    if(amount>.01){
      crumple(obj,p,normal,amount)
      driverImpact(this,obj)
      this.physics.reshape(obj)
      this.emit('crumple',p.clone(),clamp(severity*6,.65,7),normal,obj)
    }
    if(obj.damage>.94)this.ignite(obj,this.range(.09,.23))
  }

  wreck(obj) {
    if(obj.wrecked || !obj.body)return
    this.activate(obj)
    obj.wrecked=true
    obj.fuse=undefined
    driverImpact(this,obj,true)
    const tanker=obj.kind==='tanker'
    // Vent the fuel tank off-centre. Loose parts start with v + omega x r
    // and the remaining chassis receives their opposite ejection impulses.
    const charge=vec(0,tanker?.2:-.23,tanker?.87:1.04).applyQuaternion(obj.q).add(obj.p)
    const velocity=toVec(obj.body.linvel()), omega=toVec(obj.body.angvel())
    const com=toVec(obj.body.worldCom())
    const panels=detachPanels(obj)
    const panelMass=tanker?.055:.023
    this.physics.shedMass(obj,panelMass*panels.length)
    for (const part of obj.full) {
      part.color = part.mat===MAT.GLASS ? 0x13181e : part.mat===MAT.METAL?0x55514d:0x393631
      if (part.mat===MAT.GLOW||part.cabin) part.mat=MAT.PLAIN
    }
    // The ground reflects pressure back into a low vehicle. A car already in
    // flight retains its trajectory instead of jumping upwards a second time.
    const road=this.physics.ray(obj.p,vec(0,-1,0),obj.s.y*.5+3,obj)
    if(road){
      const reflection=clamp(1-(road.dist-obj.s.y*.5)/3,0,1)
      this.kick(obj,UP.clone().multiplyScalar(obj.mass*reflection*(tanker?8.6:6.1)),charge)
    }
    this.score.destroy(obj)
    this.award(obj.p,tanker?3000:750,'vehicle')
    this.emit('fire',obj.p.clone(),tanker?4.8:2.1,null,obj)
    this.blast(charge,tanker?17.5:5.5,null,null,obj)
    for(const panel of panels) {
      const local=panel.p.clone()
      if(local.y>0)local.y+=.21
      else local.z+=Math.sign(local.z)*.18
      const centre=local.applyQuaternion(obj.q).add(obj.p)
      const arm=centre.clone().sub(com)
      const ejection=centre.clone().sub(charge).normalize().addScaledVector(UP,.7)
        .add(this.scatter(.39)).setLength(this.range(8,19))
      const q=obj.q.clone().multiply(panel.q), size=panel.s.clone()
      size.y=Math.max(.08,size.y)
      const fragment={p:centre,q,s:size,kind:'panel',active:true,rubble:true,
        mass:panelMass,parts:[{...panel,p:vec(),q:ID,color:0x62584d,mat:MAT.METAL}]}
      const v=vec().crossVectors(omega,arm).add(velocity).add(ejection)
      this.addRubble(fragment,v)
      this.kick(obj,v.clone().sub(velocity).multiplyScalar(-fragment.mass),centre)
    }
  }

  // At a contact point angular velocity can add a substantial closing speed
  // even when a tumbling beam's centre has almost stopped translating.
  pointSpeed(obj,point) {
    if(obj.active&&obj.beforeV)return vec().crossVectors(obj.beforeW,point.clone().sub(obj.p)).add(obj.beforeV)
    if(obj.vehicle)return vec(0,0,-obj.velocity).applyQuaternion(obj.q)
    if(obj.body)return vec().crossVectors(obj.body.angvel(),point.clone().sub(obj.p)).add(obj.body.linvel())
    return vec()
  }

  resolve(a,b,hit) {
    if(!a || !b)return
    if(a===this.held || b===this.held)return ram(this,a,b,hit)
    // What a responder's shell broke loose is not the player's doing either,
    // unless the player throws something at it.
    if((a.unpaid||b.unpaid)&&!this.unpaid&&!(a.thrown>0||b.thrown>0)){
      this.unpaid=true
      try{return this.resolve(a,b,hit)}finally{this.unpaid=false}
    }
    if(a.active&&!a.body||b.active&&!b.body)return
    const {point,normal}=hit
    // Retain the actual contact patch even for soft landings, or for a
    // chunk that touches down before its breakup grace period expires.
    if(a.masonry && (b.kind==='ground'||b.kind==='ruin'))this.land(a,point,b,normal.y)
    if(b.masonry && (a.kind==='ground'||a.kind==='ruin'))this.land(b,point,a,-normal.y)
    const va=this.pointSpeed(a,point),vb=this.pointSpeed(b,point)
    const speed=normal.dot(vb)-normal.dot(va)
    if(a.kind==='bridge'&&a.standing)bridgeImpact(this,a,b,point,normal.clone().negate(),speed)
    if(b.kind==='bridge'&&b.standing)bridgeImpact(this,b,a,point,normal,speed)
    if(b.kind==='tower'&&(a.originTower||a.kind==='section'||a.kind==='bridge'&&a.active)){
      rubbleImpact(this,a,b,point,normal,va,hit.second,hit.patch)
    }else if(a.kind==='tower'&&(b.originTower||b.kind==='section'||b.kind==='bridge'&&b.active)){
      rubbleImpact(this,b,a,point,normal.clone().negate(),vb,hit.first,hit.patch)
    }
    if(hit.ongoing||a.active&&!a.body||b.active&&!b.body)return
    if(speed<1.6){
      if(a.masonry&&b.kind==='tower')this.land(a,point,b,normal.y)
      if(b.masonry&&a.kind==='tower')this.land(b,point,a,-normal.y)
      return
    }
    // Let the solver deliver the impact first. A helicopter that has lost
    // control can crash into a facade, a roof or another moving body.
    if(speed>4 && (a.failing||b.failing)){
      for(const [unit,other] of [[a,b],[b,a]]){
        if(!unit.failing||unit.hp<=0||(other.rubble&&other.mass<.45))continue
        unit.crashed=true
        this.response?.damage(unit,point,unit.hp,normal)
      }
    }
    if(a.military||b.military){
      const unit=a.military?a:b, striker=a.military?b:a
      const velocity=a.military?vb:va
      // Only count motion of the incoming body into the hull. A patrol
      // driving into settled debris is not a projectile hit. Combine the
      // contact patches of a compound chassis into a single damage event.
      const approach=Math.min(speed,normal.dot(velocity)*(a.military?1:-1))
      const falling=striker.kind==='falling'
      if(!striker.military && !(striker.bladeOwner&&striker.bladeOwner===unit.order) &&
          (striker.active||falling) && striker.mass>.065 &&
          approach>4 && unit.hp>0 && !(this.unitImpacts.get(unit)>this.time)){
        const energy=.5*striker.mass*approach*approach
        if(energy>14){
          this.unitImpacts.set(unit,this.time+.18)
          const amount=Math.min(330,Math.sqrt(energy-14)*(falling?5.4:4.1))
          const transfer=approach/(1/striker.mass+1/unit.mass)
          const delivered=hit.impulse>0?Math.min(transfer,hit.impulse):transfer
          const impulse=normal.clone().multiplyScalar(a.military?delivered:-delivered)
          this.response?.damage(unit,point,amount,velocity.normalize(),impulse)
        }
      }
    }
    // Breakaway roadside fittings have finite inertia even on the first
    // tick, while their colliders are still attached to the street.
    const invMass=o=>o.active||o.vehicle ? 1/o.mass :
      (a.vehicle||b.vehicle)&&(o.kind==='bin'||o.kind==='lamp'||o.kind==='tree'||o.kind==='sculpture')?1/massOf(o):0
    const reduced=1/(invMass(a)+invMass(b))
    if(!Number.isFinite(reduced))return
    const energy=.5*reduced*speed*speed
    const solid=o=>o.kind==='ground'||o.kind==='tower'||o.kind==='ruin'||o.kind==='bridge'
    if(a.kind==='section'&&solid(b)||b.kind==='section'&&solid(a)){
      this.emit('slabLand',point.clone(),energy,a.kind==='section'?normal:normal.clone().negate())
    }
    this.collision(a,b,point,normal,speed,energy,hit.second)
    this.collision(b,a,point,normal.clone().negate(),speed,energy,hit.first)
    // Let a heavy blow punch out the slab first. A split fragment has
    // already passed its load to a new body and must never deposit twice.
    if(a.masonry&&a.body&&b.kind==='tower')this.land(a,point,b,normal.y)
    if(b.masonry&&b.body&&a.kind==='tower')this.land(b,point,a,-normal.y)
  }

  land(obj,point,surface,up){
    if((surface?.kind==='tower'||surface?.elevated)&&(up<.72||obj.p.y<point.y-.01))return
    const {volume,tower}=obj.masonry
    if(deposit(this,point,volume,tower,surface,obj.chain))obj.masonry=null
  }

  collision(a,b,p,normal,speed,energy,target) {
    if(a.military||a.kind==='bridge'||a.kind==='tower'||a.kind==='ground'||a.kind==='ruin'||a.kind==='falling')return
    if (!a.active) {
      // Mounted props and guided traffic begin with infinite solver mass.
      // Carry momentum from the first substantial impact into the freed body.
      if(energy<(a.vehicle?4:a.kind==='tree'?3:.8)||!a.collider)return
      this.activate(a)
      const impulse=Math.min(a.mass*speed,2*energy/speed)
      this.kick(a,normal.clone().multiplyScalar(impulse),p)
      if(!a.hit&&!a.vehicle)this.award(p,60)
      a.hit=true
    }
    if (!a.body)return
    if (a.kind==='section') {
      if(this.time>(a.armAt??a.spawned+.17) && speed>4 && energy>42 && !b.rubble){
        this.split(a,p,normal)
      }
      return
    }
    if (a.thrown>0 && speed>4) {
      a.thrown=0
      a.body.enableCcd(false)
      // Something as light as a bin or a lamp post dents, it does not go off
      // like a grenade.
      if(!a.vehicle&&a.mass>=.5)this.blast(p,clamp(5+Math.sqrt(energy)*.056,6.6,10.3),normal.clone().negate(),{obj:b,p,...target},a)
      this.award(p,375)
    }
    // Crushing is governed by closing energy per tonne, not world speed.
    // Grazing contact with a street or a lightweight fragment cannot ignite a car.
    if(a.vehicle && !a.wrecked && this.time>=(a.nextDent||0)){
      const severity=crashSeverity(a,p,speed,energy)
      if(severity>.045){
        a.nextDent=this.time+.085
        this.damageVehicle(a,p,normal,severity)
      }
    } else if(!a.vehicle && energy>16 && !(a.noiseUntil>this.time)){
      this.emit('impact',p.clone(),clamp(Math.sqrt(energy)*.24,1.1,4.7),normal)
      a.noiseUntil=this.time+.35
    }
    if (b.kind==='tower' && !a.originTower && energy>300 && speed>12 && !(a.breakUntil>this.time)){
      a.breakUntil=this.time+.16
      const tiles=fracture(b,p,clamp(Math.sqrt(energy)*.13,2.4,8.4))
      if(target?.tile?.alive && breakTile(target.row,target.tile))tiles.push(target.tile)
      if(tiles.length)this.wound(b,tiles,p,'impact')
    }
  }

  step(dt,{origin,dir,weapon=0,fire=false,rate=1}) {
    if (this.score.ended) return
    this.viewer=origin
    this.time+=dt
    this.response?.step(dt,origin)
    for (let i=0;i<this.cooldowns.length;i++) this.cooldowns[i]=Math.max(0,this.cooldowns[i]-dt)
    this.cutDelay-=dt
    this.trigger(origin,dir,weapon,fire,dt)
    this.advanceShots(dt)
    this.advanceWells(dt)
    this.advanceFalls(dt)
    advanceBridges(this,dt)
    settleRuins(this)
    this.rebuild()
    if (this.held) this.hold(origin,dir,dt,1/rate)
    updateSignals(this.lamps,this.time)
    this.trafficGrid.update(this.active,this.held,this.response?.units,this.ruins,this.cars,this.crowd?.hitBins,this.craters)
    const player=this.trafficGrid.player
    const playerTraffic=player&&!player.vanished?player.traffic:null
    advanceTraffic(this,dt,origin)
    for (const a of this.active) {
      if (a.thrown>0) {
        a.thrown=Math.max(0,a.thrown-dt)
        if (!a.thrown) a.body.enableCcd(false)
      }
      if (a.fuse!==undefined && this.time>=a.fuse && a!==this.held) this.wreck(a)
    }
    for(const a of this.active){
      if(a.body.isSleeping()){
        a.beforeV=null
        continue
      }
      const v=a.body.linvel()
      a.beforeV=v
      a.beforeW=a.body.angvel()
      a.speedBefore=Math.hypot(v.x,v.y,v.z)
      if(!a.thrown && a!==this.held){
        // The discrete solver already catches a vehicle moving less than its
        // width each tick. A fast, thin prop only needs a sweep on approach
        // to an obstruction. Held and deliberately thrown objects always use CCD.
        let sweep=false
        if((a.originTower?a.speedBefore>12:!a.rubble&&a.speedBefore>52) &&
          a.speedBefore*dt>Math.min(a.s.x,a.s.y,a.s.z)*.65){
          const dir=toVec(v).normalize()
          const front=halfExtent(a.s,a.q,dir)
          if(a.speedBefore*dt>front && this.physics.ray(a.p,dir,a.speedBefore*dt+front,a))sweep=true
        }
        if(sweep!==a.body.isCcdEnabled())a.body.enableCcd(sweep)
      }
    }
    const contacts=this.physics.step()
    settleBridges(this,dt)
    for (const a of this.active) {
      const resting=a.body.isSleeping()
      if(!resting&&a.crushed&&a.beforeV&&!a.thrown&&a!==this.held){
        // Intersecting slabs can receive a large separation impulse when
        // their supporting floor vanishes. Keep the positional correction,
        // but only a small fraction of the incoming speed can rebound.
        const v=toVec(a.body.linvel())
        const limit=Math.max(a.beforeV.y,Math.min(3.2,.16+.093*a.speedBefore))
        const speed=a.speedBefore+gravity*dt+.15
        if(v.y>limit || v.lengthSq()>speed*speed){
          v.y=Math.min(limit,v.y)
          a.body.setLinvel(v.clampLength(0,speed),false)
        }
      }
      if(!resting||!a.resting)this.physics.read(a)
      if(resting && a.vehicle)a.velocity=0
      a.resting=resting
      if(a.p.y<WATER&&a!==this.held&&!a.submerged&&!onLand(a.p.x,a.p.z)){
        a.submerged=true
        const speed=Math.max(0,-(a.beforeV?.y||0))
        if(speed>1.3&&a.mass>.028)this.emit('splash',a.p.clone().setY(WATER),clamp(Math.cbrt(a.mass*speed**2)*.49,.62,9))
        a.fuse=undefined
        if(a.military&&a.hp>0)this.response?.damage(a,a.p,a.hp)
        if(a.vehicle&&!a.wrecked){
          a.wrecked=true
          this.score.destroy(a)
          this.award(a.p,a.kind==='tanker'?3000:750,'vehicle')
        }
        a.body.setLinearDamping(1.63)
        a.body.setAngularDamping(1.75)
      }
      if(a.driver&&a.occupied)advanceDriver(this,a)
      if (a.p.y< -14 || !inWorld(a.p.x,a.p.z,-55)) this.remove(a)
      else if (!a.submerged&&a.kind==='section' && this.time>a.breakAt) this.split(a)
    }
    for (const [a,b,contact] of contacts)this.resolve(a,b,contact)
    this.rebuild()
    playerTraffic?.finish(this,player)
    if(this.crowd?.people)advanceHazards(this,dt)
  }

  dispose() {
    if(!this.physics)return
    this.physics.dispose()
    releaseDispatch(this)
    // A results screen, map, or test cleanup hook may outlive this run.
    // Release the city and the callbacks that lead back to it immediately.
    this.score.onIncident=this.score.onDestroyed=this.score.onCasualty=this.score.onEvacuated=null
    this.physics=this.city=this.trafficGrid=this.emit=null
    this.crowd=this.response=this.fx=this.held=this.craters=this.alarm=null
    for(const items of [this.objects,this.lamps,this.cars,this.ruins,this.falling,this.bridges,
      this.projectiles,this.wells,this.meteors])items.length=0
    for(const items of [this.active,this.rubble,this.ruinOwners,this.settling,this.changed])items.clear()
    this.roofRuins?.clear()
  }
}
