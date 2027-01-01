import { vec, UP, TOOLS, MAT, clamp, seeded, toVec } from './common.js'
import {groundAt,inWorld,onLand,WATER} from './world.js'
import {closeSystems} from './systems.js'
import {Craters} from './craters.js'
import {Mounting,isGround,LOOSE} from './mounting.js'
import { district } from './district.js'
import { Physics, gravity, halfExtent, massOf } from './physics.js'
import { Score, blame, deedOf, nobodys, remember } from './score.js'
import { DEEDS } from './pay.js'
import { GuidedCars } from './guided-cars.js'
import { DriverAlarm } from './driver-alarm.js'
import { advanceTraffic, traffic, updateSignals, crumple, TrafficGrid, crashSeverity } from './traffic.js'
import {
  breakTile, fracture, detachUnsupported, weakestJoint, pruneRoof
} from './structure.js'
import { scars } from './wreckage.js'
import { shedRoof } from './roof-support.js'
import { breakMix, dropIslands, crash, split, piece, addRubble, countRubble, land } from './debris.js'
import { collapse, advanceFalls, lower } from './collapse.js'
import { rubbleImpact } from './rubble-impact.js'
import { ram } from './held-impact.js'
import { bridgeImpact } from './bridge-damage.js'
import { advanceBridges,settleBridges } from './bridge-collapse.js'
import { boatImpact,floodFleet } from './boat-damage.js'
import { launchFleet,mountFleet,advanceFleet } from './fleet-motion.js'
import { advanceLandings } from './landing-craft.js'
import {advanceDriver,driverImpact,retireDriver} from './drivers.js'
import { explodeCar, writeOff } from './car-wreck.js'
import { exposeOffices } from './interior.js'
import { rollOut } from './pilot-car.js'
import { advanceHazards } from './hazards.js'
import { releaseDispatch } from './dispatch.js'
import { settleRuins, releaseRuins } from './ruins.js'
import { openStations, loosen, advanceStations } from './petrol.js'
import { Indoors } from './indoors.js'
import { crushInside } from './indoor-damage.js'
import { grab, hold, trigger, advanceShots } from './arena-tools.js'
import { cut, exactHit, advanceWells, blast, shock } from './arena-blast.js'
import { unstack, unload } from './areas/docks-stacks.js'

// Things thrown out over the water exist as far as the boats go.
const REACH = 104

// Simulation runs on the fixed physics clock. The real-time score timer is
// independent, so engaging slow time never gives extra time in Time Attack.
// Cars and trees caught between a falling block and the street are pressed
// flat, not shot up, away or into the road by the solver pushing the shapes
// apart. Nothing leaves a collapse much faster than a falling floor.
const squeezed=4
const shoved=18
function settle(a){
  const v=a.body.linvel(),y=Math.min(v.y,Math.max(squeezed,a.beforeV.y))
  const most=Math.max(shoved,a.speedBefore+.3),speed=Math.sqrt(v.x*v.x+y*y+v.z*v.z)
  if(y===v.y&&speed<=most)return
  const k=Math.min(1,most/speed)
  a.body.setLinvel({x:v.x*k,y:y*k,z:v.z*k},false)
}

// How fast a body came in, before the solver answered. Traffic has a speed
// along its lane, everything else a vector.
function pace(o){
  const v=o.active&&o.beforeV||o.velocity||0
  return typeof v==='number'?v*v:v.x*v.x+v.y*v.y+v.z*v.z
}

export class Arena {
  // `deferred` leaves the collision shapes to a caller of `colliders()`.
  constructor(mode='free', emit=()=>{}, deferred=false, {areas=false}={}) {
    // Drivers hear the same events as the crowd and the loudspeakers.
    this.emit = (kind,p,size,dir,obj)=>{
      this.alarm?.hear(kind,p,size)
      emit(kind,p,size,dir,obj)
    }
    this.random = seeded(0x24ad7)
    this.time = 0
    this.difficulty='easy'
    this.score = new Score(mode)
    this.deed = null
    this.physics = new Physics()
    this.city = district({areas})
    this.areas=this.city.areas
    this.bridges=this.city.bridges
    this.cars = traffic(this.city)
    this.trafficGrid = new TrafficGrid(car=>this.activate(car),this.city)
    this.alarm = this.trafficGrid.alarm = new DriverAlarm(this)
    this.objects = [...this.city.props, ...this.cars]
    // Trees, lamps and benches stand where they are until activate() frees them.
    for(const o of this.city.props)o.rooted=!(o.active||o.vehicle||o.military||o.rubble)
    openStations(this)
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
    this.cutterHeat = 0             // see cutter.js
    this.cutterHot = false
    this.cutDelay = 0
    this.cooldowns = TOOLS.map(()=>0)
    this.waitForRelease = false
    this.craters=new Craters(this)
    this.inside=null
    this.storeys=[]
    this.indoors=new Indoors(this)
    launchFleet(this)
    this.landings=[]
    if(!deferred)this.setupColliders(areas===true)
  }

  // A test that builds one district wants it solid at once. With the whole
  // world the far shores follow while the game runs, see mounting.js.
  setupColliders(later=false) {
    for(const _ of this.colliders());
    if(!later)this.physics.mounting?.finish()
  }

  // Yields between buildings and vehicles, so a menu can stay responsive.
  *colliders() {
    const ph = this.physics,mounting=ph.mounting=new Mounting(ph)
    if(this.city.expanded)ph.expandHarbor()
    for (const a of this.city.fixed) if(isGround(a))mounting.add('ground',a)
    for (const b of this.city.towers) {
      b.kind = 'tower'
      if(mounting.add('tower',b))yield
    }
    let count=0
    for (const a of this.city.props) if(mounting.add('prop',a)&&++count%64===0)yield
    for (const a of this.petrol??[]) for (const o of a.pieces) ph.mount(o)
    for (const car of this.cars) { ph.attach(car,true); if(++count%64===0)yield }
    ph.guides=new GuidedCars(ph,this.cars)
    if(this.city.expanded)for(const b of this.bridges)for(const u of b.units)ph.mountBridge(u)
    mountFleet(this)
    ph.sync()
  }

  range(min,max) { return min + this.random()*(max-min) }
  scatter(size) {
    return vec(this.range(-1,1),this.range(-1,1),this.range(-1,1)).setLength(size)
  }

  // `deed` is the chain that this belongs to, if it is not what is at work right now.
  award(p,points,category,deed,building) {
    if(this.unpaid||deed?.unpaid)return
    const size=this.score.add(points,category,deed??this.deed,building)
    if(size)this.emit('hit',p.clone(),size)
  }

  grab(origin,dir){return grab(this,origin,dir)}
  hold(origin,dir,dt,pace){hold(this,origin,dir,dt,pace)}
  trigger(origin,dir,weapon,fire,dt){return trigger(this,origin,dir,weapon,fire,dt)}
  advanceShots(dt){advanceShots(this,dt)}

  streetHeight(p){
    return this.craters?.heightAt(p.x,p.z)??groundAt(p.x,p.z)
  }

  excavate(bowl,point){
    const r=bowl.radius+2
    for(const obj of this.objects){
      const level=groundAt(obj.p.x,obj.p.z)
      if(obj.military||obj.p.y>level+8||(obj.p.x-bowl.x)**2+(obj.p.z-bowl.z)**2>r*r)continue
      if(this.streetHeight(obj.p)>=level-.16)continue
      if(obj.active)obj.body?.wakeUp()
      else this.activate(obj)
    }
    this.emit('excavate',point.clone(),bowl.radius,UP)
  }

  cut(hit,dir){return blame(this,false,()=>cut(this,hit,dir),DEEDS.cutter)}
  exactHit(hit,tiles){exactHit(this,hit,tiles)}
  advanceWells(dt){if(this.wells.length)blame(this,false,()=>advanceWells(this,dt),DEEDS.well)}
  blast(p,radius,dir,hit,source,projectile){blast(this,p,radius,dir,hit,source,projectile)}

  // Whoever pushed a body last answers for what it hits.
  kick(obj,impulse,point) {
    // The rails hold a train until a push is strong enough, see train-wreck.js.
    if(obj.rail)return obj.rail.push(obj,impulse,point)
    obj.unpaid=!!this.unpaid
    remember(this,obj)
    obj.body.applyImpulseAtPoint(impulse,point,true)
    // Thin sheets have very little inertia about one axis. Limit rotation
    // to what the solver can resolve in a single fixed step.
    const spin=toVec(obj.body.angvel())
    const cap=Math.min(22,28/Math.sqrt(Math.max(obj.s.x,obj.s.y,obj.s.z)))
    if(spin.lengthSq()>cap*cap)obj.body.setAngvel(spin.setLength(cap),true)
  }

  shock(p,reach,strength,source){
    this.physics.mounting?.reach(p,reach+LOOSE,true)
    shock(this,p,reach,strength,source)
  }
  dropIslands(b,islands,chain,span=null){return dropIslands(this,b,islands,chain,span)}

  wound(b,tiles,p,source,chain,isolated) {
    if (!tiles.length) return
    if(chain?.unpaid&&!this.unpaid)return blame(this,true,()=>this.wound(b,tiles,p,source,chain,isolated))
    // A collapse that is at work takes this building along.
    if(this.deed?.id)chain??=this.deed
    b.unpaid=!!this.unpaid
    isolated??=detachUnsupported(b,tiles)
    scars(b,tiles)
    for (const furniture of exposeOffices(b,tiles,this.storeys)) this.addRubble(furniture,vec(),false)
    const fittings=pruneRoof(b,b.rows.at(-1))
    const outward = vec(p.x-b.x,.6,p.z-b.z).normalize()
    const size = Math.min(7,Math.sqrt(tiles.length)*1.2)
    this.emit('shatter',p.clone(),size,outward,breakMix(tiles,b))
    this.crowd?.uncover?.(b,tiles)
    this.award(p,tiles.reduce((v,t)=>v+(t.wall?125:75),0),'structure',chain,b)
    // Nothing is left of a storey that has lost its last bay.
    if(!b.front)lower(this,b,chain)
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
      chain=b.failure?.chain??chain??this.score.beginChain(this.unpaid,this.deed?.cause??this.deed?.begins)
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
    if(this.changed.size){
      this.unmeshed??=new Set()
      for(const b of this.changed)this.unmeshed.add(b)
      releaseRuins(this)
      this.changed.clear()
      this.revision++
    }
    // Bays go one after another while a storey is crushed under a block that
    // covers them. Mesh what is left of it a few times a second, but at once
    // when a whole storey has gone, so that nobody can hit it any more.
    if(this.unmeshed)for(const b of this.unmeshed){
      if(b.crushing?.size&&this.time<b.meshAt&&b.meshRows===b.rows.length)continue
      b.meshRows=b.rows.length
      b.meshAt=this.time+.12
      this.unmeshed.delete(b)
      this.physics.rebuild(b)
    }
  }

  collapse(b){collapse(this,b)}
  advanceFalls(dt){advanceFalls(this,dt)}
  crash(...hit){crash(this,...hit)}

  // The pieces answer to whoever moved the whole.
  split(obj,point,normal){
    blame(this,obj.unpaid,()=>split(this,obj,point,normal))
  }

  piece(part,velocity,whole){return piece(this,part,velocity,whole)}
  addRubble(obj,velocity,spin){addRubble(this,obj,velocity,spin)}

  activate(obj) {
    if (obj.active || obj.rail || obj.kind==='ruin' || obj.kind==='bridge' || obj.kind==='boat' || obj.kind==='structure'&&!obj.rubble) return
    this.physics.mounting?.reach(obj.p,LOOSE)
    if(obj.tiers)unstack(this,obj)
    // A pile of trunks or a pack of boards comes apart into what it is made of.
    obj.spill?.(this,obj)
    this.physics.awaken(obj)
    obj.rooted=false
    if(this.unpaid)obj.unpaid=true
    if(obj.kind==='lamp')for(const a of obj.parts) {
      if(a.mat===MAT.GLOW){a.mat=MAT.PLAIN;a.color=0x32353a}
    }
    // What was wedged in a pile has been knocked loose again.
    if(this.wedged?.delete(obj)&&obj.rubble)obj.kind==='structure'?this.structures?.wrecks.add(obj):countRubble(this,obj)
    obj.pile=null
    this.active.add(obj)
    if(obj.station)loosen(this,obj)
    // A hydrant or a street cabinet comes off its pipe or its cable.
    obj.uprooted?.(obj)
    if(obj.above)unload(this,obj)
  }

  remove(obj) {
    if (this.held===obj) this.held=null
    this.physics.remove(obj)
    this.active.delete(obj)
    this.rubble.delete(obj)
    this.wedged?.delete(obj)
    if(obj.vehicle){
      retireDriver(this,obj)
      const car=this.cars.indexOf(obj)
      if(car!==-1)this.cars.splice(car,1)
    }
    const i = this.objects.indexOf(obj)
    if (i>=0) this.objects.splice(i,1)
    obj.removed=true
  }

  ignite(obj,delay) {
    if (obj.wrecked || !obj.body) return
    this.activate(obj)
    const at=this.time+delay
    if(obj.fuse<=at)return
    obj.fuse=at
    // Lit by nobody's fire it goes up for nobody, also if it was loose before.
    if(this.unpaid)obj.unpaid=true
  }

  damageVehicle(obj,p,normal,severity) {
    if(obj.wrecked || !obj.body || severity<.045)return
    this.activate(obj)
    // Whoever dents it answers for the fire that may follow, see ignite().
    obj.unpaid=!!this.unpaid
    remember(this,obj)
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
    explodeCar(this,obj)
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
    this.deed=null
    if(a===this.held || b===this.held)return ram(this,a,b,hit)
    // What a responder's shell broke loose is not the player's doing either,
    // unless the player sends something into it.
    const [fast,slow]=pace(a)>=pace(b)?[a,b]:[b,a]
    if((nobodys(this,fast,slow)||this.flood?.carries(fast))&&!this.unpaid&&!(a.thrown>0||b.thrown>0)){
      return blame(this,true,()=>this.resolve(a,b,hit))
    }
    this.deed=deedOf(this,fast)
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
    if(a.kind==='boat')boatImpact(this,a,b,point,normal.clone().negate(),speed)
    if(b.kind==='boat')boatImpact(this,b,a,point,normal,speed)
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
    // tick, while their colliders are still attached to the street. So does
    // rubble that is stuck in a pile. A tree of the woods has its roots in the ground.
    const invMass=o=>o.active||o.vehicle||o.rubble ? 1/o.mass :
      (a.vehicle||b.vehicle)&&(o.kind==='bin'||o.kind==='lamp'||o.kind==='tree'||o.kind==='sculpture')?1/(massOf(o)+(o.rooted??0)):0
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

  land(obj,point,surface,up){land(this,obj,point,surface,up)}

  collision(a,b,p,normal,speed,energy,target) {
    if(a.kind==='structure')return this.structures?.struck(a,b,p,normal,speed,energy)
    if(a.military||a.kind==='bridge'||a.kind==='boat'||a.kind==='tower'||a.kind==='ground'||a.kind==='ruin'||a.kind==='falling')return
    if (!a.active) {
      // Mounted props and guided traffic begin with infinite solver mass.
      // Carry momentum from the first substantial impact into the freed body.
      if(energy<(a.hold??(a.vehicle?4:a.kind==='tree'?3:.8))||!a.collider)return
      this.activate(a)
      const impulse=Math.min(a.mass*speed,2*energy/speed)
      this.kick(a,normal.clone().multiplyScalar(impulse),p)
      if(!a.hit&&!a.vehicle)this.award(p,60)
      a.hit=true
      // Whatever it knocks over next is not the player's doing either.
      if(this.unpaid)a.unpaid=true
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
    } else if(!a.vehicle && energy>16 && !(a.noiseUntil>this.time) && !(a.crushed&&this.clatterUntil>this.time)){
      this.emit('impact',p.clone(),clamp(Math.sqrt(energy)*.24,1.1,4.7),normal)
      a.noiseUntil=this.time+.35
      // Dozens of pieces of one building land at once. One of them speaks.
      if(a.crushed)this.clatterUntil=this.time+.045
    }
    const spared=target?.fitting&&crushInside(this,a,target,p,normal,a.beforeV??this.pointSpeed(a,p),energy)
    if (b.kind==='tower' && !a.originTower && energy>300 && speed>12 && !(a.breakUntil>this.time)){
      a.breakUntil=this.time+.16
      const tiles=fracture(b,p,clamp(Math.sqrt(energy)*.13,2.4,8.4))
      if(!spared && target?.tile?.alive && breakTile(target.row,target.tile))tiles.push(target.tile)
      if(tiles.length)this.wound(b,tiles,p,'impact')
    }
  }

  step(dt,{origin,dir,weapon=0,fire=false,rate=1}) {
    if (this.score.ended) return
    this.viewer=origin
    this.physics.mounting?.step(this)
    this.time+=dt
    this.response?.step(dt,origin)
    for (let i=0;i<this.cooldowns.length;i++) this.cooldowns[i]=Math.max(0,this.cooldowns[i]-dt)
    this.cutDelay-=dt
    this.trigger(origin,dir,weapon,fire,dt)
    this.advanceShots(dt)
    this.advanceWells(dt)
    this.advanceFalls(dt)
    advanceBridges(this,dt)
    advanceFleet(this,dt)
    if(this.landings?.length)advanceLandings(this,dt)
    floodFleet(this,dt)
    if(this.leaks?.size)advanceStations(this)
    settleRuins(this)
    this.rebuild()
    this.indoors?.step(dt)
    if (this.held) this.hold(origin,dir,dt,1/rate)
    updateSignals(this.lamps,this.time,this.power,this.physics.steps)
    this.trafficGrid.update(this.active,this.held,this.response?.units,this.ruins,this.cars,this.crowd?.hitBins,this.craters)
    // Animals on the road, see livestock.js. Cars brake for them.
    if(this.livestock)for(const a of this.livestock.strays)this.trafficGrid.push(a)
    const player=this.trafficGrid.player
    const playerTraffic=player&&!player.vanished?player.traffic:null
    if(this.rolling?.length)rollOut(this,dt)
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
        if(a.beforeV!==null)a.beforeV=null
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
          if(a.speedBefore*dt>front && this.physics.ray(a.p,dir,a.speedBefore*dt+front,a,false,true))sweep=true
        }
        if(sweep!==a.body.isCcdEnabled())a.body.enableCcd(sweep)
      }
    }
    const contacts=this.physics.step()
    settleBridges(this,dt)
    if(this.falling.length)this.unsettled=this.time+2
    for (const a of this.active) {
      const resting=a.body.isSleeping()
      // Most of the rubble has lain still since the last step. Its place is
      // known and nothing but time can still do anything to it.
      if(resting&&a.resting){
        if(a.driver&&a.occupied)advanceDriver(this,a)
        if(a.kind==='section'&&!a.submerged&&this.time>a.breakAt)this.split(a)
        continue
      }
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
      else if(!resting&&a.beforeV&&!a.thrown&&!a.military&&a!==this.held&&this.time<this.unsettled)settle(a)
      this.physics.read(a)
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
          writeOff(this,a)
        }
        a.body.setLinearDamping(1.63)
        a.body.setAngularDamping(1.75)
      }
      if(a.driver&&a.occupied)advanceDriver(this,a)
      if (a.p.y< -14 || !inWorld(a.p.x,a.p.z,-REACH)) this.remove(a)
      else if (!a.submerged&&a.kind==='section' && this.time>a.breakAt) this.split(a)
    }
    for (const [a,b,contact] of contacts)this.resolve(a,b,contact)
    this.deed=null
    this.rebuild()
    playerTraffic?.finish(this,player)
    if(this.systems)for(let i=0;i<this.systems.length;i++)this.systems[i].step?.(dt)
    if(this.crowd?.people)advanceHazards(this,dt)
  }

  dispose() {
    if(!this.physics)return
    closeSystems(this)
    this.indoors?.dispose()
    this.physics.dispose()
    releaseDispatch(this)
    // A results screen, map, or test cleanup hook may outlive this run.
    // Release the city and the callbacks that lead back to it immediately.
    this.score.onIncident=this.score.onDestroyed=this.score.onCasualty=this.score.onEvacuated=this.score.onRescued=this.score.onHurt=null
    this.physics=this.city=this.trafficGrid=this.emit=null
    this.inside=this.crowd=this.response=this.fx=this.held=this.craters=this.alarm=null
    for(const items of [this.objects,this.lamps,this.cars,this.ruins,this.falling,this.bridges,
      this.projectiles,this.wells,this.meteors,this.rolling??[],this.boats??[],this.landings??[],this.hulks??[],this.flotsam??[],this.petrol??[]])items.length=0
    for(const items of [this.active,this.rubble,this.ruinOwners,this.settling,this.changed])items.clear()
    this.leaks?.clear()
    this.unmeshed?.clear()
    this.wedged?.clear()
    this.struck?.clear()
    if(this.debris)this.debris.length=0
    this.roofRuins?.clear()
  }
}
