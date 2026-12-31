import {Euler} from 'three'
import {vec,quat,rot,seeded,TAU,PITCH,clamp,damp,FORWARD,UP,MAT,ARMOR_DELAY} from './common.js'
import {buildUnit,updateUnit,rememberRotor,strikeRotor} from './fleet.js'
import {bridgeShot} from './bridge-damage.js'
import {shellStrike} from './autocannon.js'
import {waterPoint} from './world.js'
import {arrive,homeward,givenUp,driveUnit,deflectUnit,streetAccess,streetTarget} from './dispatch.js'
import {destination,relocate} from './navigation.js'
import {flightEnvelope,adjustOrbit,separationFloor} from './flight.js'
import {fireReachable} from './fire-access.js'
import {pedestrianHead} from './crowd-model.js'
import {cover,obstacle,inView,flyIn} from './spawn-sight.js'
import {strikeCraft,shotAt} from './pilot.js'
import {tendGarage} from './garage.js'
import {enter,flySortie,wound} from './sortie.js'
import {advanceMissiles,upset} from './missiles.js'
import {advanceWrecks} from './unit-wrecks.js'
import {wreckShapes} from './fighter-wreck.js'
import {blame} from './score.js'
import {escorted,heldOut,nextOfConvoy,roomForSquad} from './army-arrival.js'
import {Medics} from './medics.js'

// Each new building is a separate incident. Subsequent shears of the
// same tower add only newly lost floors. An arcade combo never changes this.
const severity={
  tower:125,floors:3,bridge:160,traffic:14,tanker:42,patrol:38,apc:65,engine:35,tank:93,helicopter:80,fighter:120,boat:55,
  truck:70,ambulance:35,landing:90,petrol:90,
  civilian:9,officer:17,trooper:17,firefighter:13,medic:13
}
const ratings=[0,1,205,430,745,1130,1650]
const delays=[15,30,42,45,51,60,Infinity]
// Someone who tears down a lot of the city does not have to wait for the next
// star. From about three buildings on every interval shrinks, down to these
// seconds at about six.
const HASTY=[5,4,4,4,4,4,Infinity],RUIN=[450,950]
const labels=['','Patrol dispatched','Police backup','Military support','Tank division','Army deployed','F-16 air strike']
const health={patrol:75,engine:95,helicopter:125,apc:160,tank:240,fighter:110,truck:130,ambulance:85}
const waves=[
  [],
  ['patrol'],
  ['patrol','patrol'],
  ['patrol','helicopter','apc','patrol'],
  ['patrol','helicopter','apc','tank','patrol','apc'],
  ['patrol','helicopter','apc','tank','truck','truck','helicopter','patrol','apc','tank'],
  ['fighter','fighter','patrol','helicopter','apc','tank','truck','truck','helicopter','tank','apc','helicopter','patrol','tank']
]
const complements=waves.map(wave=>{
  const slots={}
  for(const kind of wave)slots[kind]=(slots[kind]||0)+1
  return Object.entries(slots)
})

function reinforcementOrder(target,streets){
  if(target.y>24)return ['helicopter','apc','truck','patrol','tank']
  if(!streets.open)return ['helicopter','patrol','apc','truck','tank']
  if(!streets.wide)return ['patrol','helicopter','apc','truck','tank']
  if(target.y>12)return ['apc','truck','helicopter','tank','patrol']
  if(streets.wide>1)return ['tank','patrol','apc','truck','helicopter']
  return ['patrol','apc','truck','tank','helicopter']
}

const weapons=new Set(['shoot','auto','shotgun','throw','well','meteor','cutterPulse','melee'])
const horizontal=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const period={patrol:10,engine:7,helicopter:18,apc:13,tank:15,fighter:16,truck:14,ambulance:9}
// They help and never fight. They come on their own calls, not with a star.
const RESCUE={engine:true,ambulance:true}
// Land vehicles come from outside the city. They set off this many seconds
// before their star is due, and before a lost one would have been replaced.
const HEADSTART=14,AIR={helicopter:true,fighter:true}
// A star does not fade while the first ones are on their way, for this long.
const EXPECTED=75,WELCOME=11
const coming=u=>u.route?.travel<u.route?.lead||!!u.aboard
// So many times a crew that cannot get out of the city tries another way.
const ATTEMPTS=3
const spare=vec(),sight=vec(),observer=vec(),flightDir=vec(),closest=vec()
const toward=vec(),turned=vec(),wanted=vec(),inverse=quat(),bank=new Euler(0,0,0,'YXZ'),attitude=quat()
const vision={fighter:420,helicopter:207,tank:159,apc:129,truck:140,patrol:76}
const settleTime=.64
const parkedLimit=8
// Aircraft hurry to the scene and home again, and are gone beyond this range.
const TRANSIT=36,HORIZON=650
// Seconds for which a call waits for a street that the player cannot see.
const PATIENCE=15,LAPSED=6

// Both seats must have unloaded. An officer waiting for the second door
// to clear is still aboard. Armored units retain a separate turret crew.
function crewLost(u){
  if(u.squad)return u.squad.spent
  return u.crew?.length===2&&!u.crew.some(a=>a.unit===u&&!a.dead)
}

function coversFire(u,fire,t){
  if(u.crew?.some(a=>a.unit===u&&!a.dead&&fireReachable(fire,a.p)))return true
  // Give the second door time to open. Blocked exits must not reserve an
  // incident indefinitely. While driving, use the planned parking spot.
  if(u.crew?.length===2||u.stopped&&t-u.unloadingAt>1.25)return false
  const spot=u.stopped?u.p:u.route?.goal
  return !!spot&&fireReachable(fire,spare.set(spot.x,0,spot.z))
}
// However many tanks are firing, they open at most two bays a second.
const BREACH_INTERVAL=.5
// Seconds between the last confirmed sighting and the first fading star.
const SIGHT_COOLDOWN=9

// Each star adds active units. Heat tracks physical damage before the arcade
// combo multiplier, so one long combo cannot skip every response tier.
export class Response {
  constructor(arena,player){
    this.arena=arena
    this.player=player
    this.rng=seeded(173912)
    this.lastKnown=player.eye.clone()
    this.observedYaw=player.yaw||0
    this.observedVelocity=vec()
    this.units=[]
    this.parked=[]
    this.shots=[]
    this.missiles=[]
    this.nextMissile=this.beepAt=0
    this.incoming=Infinity // metres to the nearest missile that follows the player
    this.nextBreach=0
    this.wrecks=[]
    this.reserve={}
    this.convoy=null
    this.rejected={}
    this.spare={}
    this.tried=new Set()
    this.round=0
    this.searched=false
    this.calls={}
    this.strength={}
    this.eligible=[]
    this.hp=100
    this.bearing=this.hit=this.points=this.level=this.serial=0
    this.alarm=this.dispatch=this.nextFire=this.advance=0
    this.lastHurt=this.lastAct=this.disabled=-Infinity
    this.wasHidden=this.searching=this.areaReported=false
    this.observe=this.reactAt=this.warning=0
    this.hadObservers=false
    this.since=this.minorDamage=0
    arena.score.onIncident=(kind,n)=>this.report((severity[kind]||0)*n)
    this.medics=new Medics(this)
  }

  get hidden(){return this.player.vanished}
  get targetLevel(){
    let target=this.level
    while(target<6 && this.points>=ratings[target+1])target++
    return target
  }
  get pending(){
    return this.hidden||this.searching ? 0 : this.targetLevel-this.level
  }
  get label(){
    if(this.arena.time-this.disabled<2.8)return 'Armor restored'
    if(!this.level)return this.points>0?'Report pending':''
    if(this.incoming<Infinity)return 'Missile incoming'
    if(this.searching)return this.areaReported?'Search expanding':'Searching'
    return labels[this.level]
  }

  // The first call of a run would build its vehicle and run the whole search
  // for the first time within a single step. Do both once while the game loads.
  rehearse(){
    for(const kind of Object.keys(health))this.spare[kind]=buildUnit(kind)
    wreckShapes()
    if(!this.arena.objects?.length)return
    for(let i=0;i<3;i++)arrive(this.arena,buildUnit('engine'),vec(28-i*56,0,28),i)
  }
  event(kind,p,size){
    const t=this.arena.time
    if(kind==='vanish'||kind==='arrival'){
      this.phase(kind==='vanish',p)
      return
    }
    this.medics.event(kind,p,size)
    if(kind==='blast'&&this.missiles.length)upset(this,p,size)
    if(kind==='blast'||kind==='fire'||kind==='collapse'){
      if(kind!=='blast'||size>=5){
        this.fireSite=p.clone()
        this.fireReport=kind!=='fire'
        this.alarm=t+11
      }
    }
    if(this.hidden || t-this.disabled<3)return
    if(weapons.has(kind)){
      if(this.searching)this.acquire()
      else this.remember()
      // Firing reveals your location and warrants a patrol. Shooting
      // into the sky cannot accumulate a military response.
      this.report(0)
    }else if(kind==='hit'&&!this.searching){
      // Small hits can help a report along, but windows and cosmetic
      // damage alone can never escalate past the first star.
      const raw=size/Math.max(1,this.arena.score.multiplier)
      const amount=Math.max(0,Math.min(3,raw/600,65-this.minorDamage))
      this.minorDamage+=amount
      this.report(amount)
    }
  }

  schedule(){
    // Keep the 15 second first report. Multiple serious incidents can
    // shorten later dispatches, with a lower limit on each interval.
    const excess=this.level>0&&this.level<6?this.points/ratings[this.level+1]-1:0
    const rate=1+clamp(excess*.78,0,1.5)
    const haste=clamp((this.points-RUIN[0])/(RUIN[1]-RUIN[0]),0,1)
    const wait=delays[this.level]/rate
    this.advance=this.since+(haste?wait+(Math.min(wait,HASTY[this.level])-wait)*haste:wait)
  }

  report(amount){
    const t=this.arena.time
    if(this.hidden||this.searching||this.arena.unpaid||t-this.disabled<3||this.arena.score.ended)return
    if(!this.points){
      this.since=t
      this.remember()
    }
    this.points=Math.min(4500,Math.max(1,this.points+amount))
    this.schedule()
    this.lastAct=t
    this.coolAt=t+17
  }

  remember(){
    this.lastKnown.copy(this.player.eye)
    this.observedYaw=this.player.yaw||0
    if(this.player.velocity)this.observedVelocity.copy(this.player.velocity)
    this.seenAt=this.arena.time
    this.lostAt=undefined
  }

  phase(hidden,p){
    const t=this.arena.time
    this.wasHidden=hidden
    this.searching=this.level>0
    this.areaReported=false
    this.warning=0
    this.lostAt=undefined
    this.reveal=t
    this.observe=t+2.6
    // An arrival can be reported to the nearest block. Capture that one
    // event now so moving after it cannot redirect a later search.
    this.areaHint=!hidden&&p?vec(Math.round(p.x/PITCH)*PITCH,Math.round(p.y/35)*35,Math.round(p.z/PITCH)*PITCH):null
    // Freeze the current stars through map use and vanishing. A search
    // starts from the old coordinates even if the player crossed the island.
    // Preserve earned reports along with the stars. A hidden player
    // cannot generate new identification from a delayed impact.
    this.since=t
    this.schedule()
    this.coolAt=t+38
    this.hit=0
  }

  acquire(){
    if(!this.searching)return
    this.searching=false
    this.areaReported=false
    this.areaHint=null
    this.warning=0
    this.remember()
    this.reactAt=this.arena.time+.42
    this.observe=this.arena.time+.15
    this.coolAt=this.arena.time+17
    this.since=this.arena.time
    this.schedule()
    this.arena.emit('reacquire',this.player.eye.clone(),this.level)
  }

  sighted(){
    const {arena,player}=this
    const visible=(p,height,range,unit)=>{
      observer.copy(p)
      observer.y+=height
      const d=sight.subVectors(player.eye,observer).length()
      return d<=range&&(d<.1||!cover(arena,observer,sight.multiplyScalar(1/d),d-.06,unit))
    }
    for(const u of this.units){
      if(u.hp<=0||!vision[u.kind]||u.failing||u.leaving||u.dislodged&&!u.stopped||!u.p)continue
      // Dismounted officers have individual sight lines below.
      if(u.kind==='patrol'&&u.crew?.length===2)continue
      // Jets are far away most of the time and do not count as a witness there,
      // and neither does anybody who is still on the way into the city.
      if((u.kind==='fighter'||coming(u))&&u.p.distanceTo(player.eye)>vision[u.kind])continue
      this.hadObservers=true
      if(visible(u.p,u.kind==='helicopter'?-.65:(u.s?.y??2)*.5+.32,vision[u.kind],u))return true
    }
    // A dismounted officer can see around a corner while the car cannot.
    for(const a of arena.crowd?.armed||[]){
      if(a.soldier){
        // Soldiers look round all the time, see soldiers.js. Ask them.
        this.hadObservers=true
        if(a.soldier.sees&&!a.dead)return true
        continue
      }
      if(a.dead||!(a.unit?.hp>0)||!this.units.includes(a.unit))continue
      this.hadObservers=true
      // Follow the same kneel and recovery as the model. A conscious
      // officer may still report a sighting, but cannot see over cover.
      if(a.injury&&a.face&&a.style?.size&&Number.isFinite(a.speed)&&Number.isFinite(a.phase)){
        if(visible(pedestrianHead(a,spare),0,vision[a.role],null))return true
      }else if(visible(a.p,1.56*(a.style?.size||1),vision[a.role],null))return true
    }
    return false
  }

  search(t){
    if(t<this.observe)return
    this.observe=t+(this.searching?.25:.15)
    if(this.sighted()){
      if(this.searching)this.acquire()
      else this.remember()
      // Nobody calls off a chase while the target is in plain sight. Stars
      // only fade behind cover, out of range or after vanishing.
      this.coolAt=Math.max(this.coolAt||0,t+SIGHT_COOLDOWN)
      return
    }
    if(!this.searching){
      // Do not lose an incident before a responding unit has even arrived.
      // Freeze the last confirmed coordinates on the first obscured sample.
      if(!this.hadObservers){
        if(t-this.since<EXPECTED&&this.units.some(coming))this.coolAt=Math.max(this.coolAt||0,t+WELCOME)
        return
      }
      this.lostAt??=t
      if(t-this.lostAt<2.4)return
      this.searching=true
      this.areaReported=false
      this.areaHint=null
      this.warning=0
      this.reveal=t
      this.coolAt=Math.max(this.coolAt||0,t+17)
    }
    if(!this.areaReported&&t-this.reveal>=6){
      this.areaReported=true
      if(this.areaHint)this.lastKnown.copy(this.areaHint)
    }
  }

  updateLevel(){
    const t=this.arena.time
    if(this.wasHidden!==!!this.hidden)this.phase(!!this.hidden)
    if(this.hidden)return
    if(this.level)this.search(t)
    if(this.pending){
      // A reported collapse stays in the queue even if the player stops
      // firing while responders are on their way. Handle one tier at a time.
      if(t<this.advance){
        // Emit one short beat at a time. Hiding or entering search drops
        // the unfinished countdown without leaving scheduled sounds behind.
        const beat=4-Math.ceil(this.advance-t)
        if(beat>this.warning&&!this.arena.score.ended){
          this.warning=beat
          this.arena.emit('dispatchWarning',this.player.eye.clone(),beat)
        }
        return
      }
      this.warning=0
      this.level++
      this.since=t
      this.schedule()
      this.coolAt=t+17
      this.arena.emit('alert',this.player.eye.clone(),this.level)
    }else if(t>=this.coolAt && this.level){
      this.warning=0
      this.level--
      this.points=ratings[this.level]
      this.minorDamage=0
      this.since=t
      this.schedule()
      this.coolAt=t+9
      if(!this.level){
        this.hadObservers=this.searching=false
        this.lostAt=undefined
      }
    }
  }

  canEngage(kind,origin){
    if(this.hidden||this.searching||this.lostAt!==undefined||this.arena.time<this.reactAt||
      this.player.arrival>0||!this.level)return false
    const eye=this.player.eye
    const range=eye.distanceTo(origin)
    if(kind==='patrol')return range<42 && eye.y-origin.y<12
    if(kind==='fighter')return this.level>=6 && range<760
    if(kind==='helicopter')return this.level>=3 && range<198
    if(kind==='apc')return this.level>=3 && range<125
    if(kind==='tank')return this.level>=4 && range<154
    if(kind==='truck')return this.level>=5 && range<135
    return false
  }


  canWait(kind){
    const t=this.arena.time,call=this.calls[kind]
    const since=call&&t-call.last<LAPSED?call.since:t
    this.calls[kind]={since,last:t}
    return t-since<PATIENCE
  }
  deploy(kind,target,fire=null){
    const u=this.spare[kind]??buildUnit(kind)
    const n=++this.serial
    this.spare[kind]=null
    Object.assign(u,{military:true,maxHp:health[kind],hp:health[kind],v:vec(),speed:0,age:0,fired:0,burst:0,
      stopped:false,cooldown:1.55+this.rng()*.52,site:target.clone(),p:vec(),q:rot(),order:n})
    if(kind==='fighter')enter(this,u,target,n)
    else if(kind==='helicopter'){
      // Reuse a vacant altitude band after a loss, even when the middle
      // aircraft fell first. A search starts independently of camera yaw.
      let prior=0
      while(this.units.some(a=>a.kind===kind&&a.hp>0&&!a.leaving&&a.band===prior*13))prior++
      const approachAngle=this.searching||this.lostAt!==undefined?n*2.39:Math.PI-this.observedYaw
      u.radius=42+prior*10
      u.band=prior*13
      u.turn=prior===1?-.235:.214
      u.orbit=flyIn(this.arena,target,approachAngle+prior*.52,
        (x,z)=>Math.max(target.y+17+u.band,this.clearance(x,z)+3),u.p)
      u.inbound=true
      u.q.copy(rot(0,Math.atan2(u.p.x-target.x,u.p.z-target.z)))
    }else if(arrive(this.arena,u,target,this.convoy?.calling?this.convoy.sequence:n,fire,this.canWait(kind))===false){
      // No way through. The next attempt can use the same vehicle.
      this.spare[kind]=u
      return null
    }
    delete this.calls[kind]
    this.arena.objects.push(u)
    this.arena.physics.attach(u,true)
    this.units.push(u)
    return u
  }

  // Whether an engine was called in this step. Every call searches the streets
  // around a fire, and near a ruin most of them fail. So each fire has a step
  // of its own, and after the last one the next round waits as before.
  callEngine(t){
    const {tried}=this
    if(this.alarm<=t)tried.clear()
    if(this.alarm<=t||t<this.nextFire)return false
    if(!tried.size)this.round=t
    const crews=this.units.filter(u=>u.kind==='engine'&&u.hp>0)
    const fires=(this.arena.fx?.fires||[]).filter(f=>fireReachable(f))
      .sort((a,b)=>b.life-a.life)
    // A reported explosion can need evacuation before flames appear.
    // Never use a rejected high roof as the fallback call.
    const report={life:1,p:this.fireSite}
    if(!fires.length&&(this.fireReport||!this.arena.fx?.fires)&&fireReachable(report))fires.push(report)
    const fire=crews.length<2&&fires.find(f=>!tried.has(f.p)&&!crews.some(u=>coversFire(u,f,t)))
    if(!fire){
      tried.clear()
      this.nextFire=this.round+1.25
      return false
    }
    tried.add(fire.p)
    if(this.deploy('engine',fire.p,fire)){
      tried.clear()
      this.nextFire=t+4
    }
    return true
  }
  // One search per step at most. Ambulances, engines and the regular units
  // take turns.
  reinforcements(){
    const t=this.arena.time
    this.searched=!this.searched&&(this.medics.call(t)||this.callEngine(t))
    if(this.searched)return
    const early=!!this.pending&&this.advance-t<HEADSTART&&!!this.arena.bridges?.length
    const level=this.level+(early?1:0)
    if(this.hidden||!level||t<this.dispatch)return
    const active=this.strength,eligible=this.eligible
    active.apc=active.patrol=active.helicopter=active.tank=active.fighter=active.truck=eligible.length=0
    active.truck=heldOut(this.arena.crowd)
    let total=0
    for(const u of this.units)if(u.hp>0&&!RESCUE[u.kind]&&!u.leaving&&!u.escort){
      active[u.kind]++
      total++
    }
    // A previous tier can still have units withdrawing. Never refill a
    // type at the expense of the current tier's total strength limit.
    if(total>=waves[level].length)return
    for(const [kind,count] of complements[level]){
      if(early&&AIR[kind]||kind==='truck'&&!roomForSquad(this.arena.crowd))continue
      const lead=this.arena.bridges?.length&&!AIR[kind]?HEADSTART:0
      if(active[kind]<count&&!(t<this.reserve[kind]-lead))eligible.push(kind)
    }
    if(!eligible.length)return
    if(eligible.length>1){
      const order=reinforcementOrder(this.lastKnown,streetAccess(this.arena,this.lastKnown))
      // Spread the first response across roles. A failed approach lets
      // the next available type attempt a route on the existing retry beat.
      // The convoy drives faster than a tank. Called at the same time it goes
      // first, or it would crawl along behind one.
      const place=k=>k==='truck'?Math.min(order.indexOf(k),order.indexOf('tank')-.5):order.indexOf(k)
      const rank=k=>(k==='fighter'?-9:place(k))+1.85*active[k]
        +(this.rejected[k]>t?10+this.rejected[k]-t:0)
      eligible.sort((a,b)=>rank(a)-rank(b))
    }
    const kind=nextOfConvoy(this,eligible)??eligible[0]
    const u=this.deploy(kind,this.lastKnown)
    if(u)u.due=early?this.advance:0
    if(this.convoy)escorted(this,kind,u)
    this.rejected[kind]=u?0:t+1.75
    this.dispatch=t+(u?1.04:.46)
  }

  clearance(x,z){
    return flightEnvelope(this.arena,x,z).floor
  }

  fly(u,dt){
    const target=u.leaving??this.lastKnown
    if(this.level&&!this.hidden&&u.turn&&!u.leaving)adjustOrbit(u,dt,target,()=>{
      const d=sight.subVectors(target,u.p).length()
      return d>1&&!!cover(this.arena,u.p,sight.multiplyScalar(1/d),d-.3,u)
    })
    u.orbit+=dt*u.turn
    const x=target.x+Math.sin(u.orbit)*u.radius
    const z=target.z-Math.cos(u.orbit)*u.radius
    const dx=x-u.p.x,dz=z-u.p.z,left=Math.hypot(dx,dz)
    if(left<45)u.inbound=false
    const k=Math.min(1,(u.inbound||u.leaving?TRANSIT:20)/Math.max(1,left))*.99
    // Test the actual banked course after steering. A distant narrow
    // spire cannot fall between point samples, and running out of climb
    // time limits ground speed instead of teleporting the airframe.
    const vx=damp(u.v.x,dx*k,2.1,dt),vz=damp(u.v.z,dz*k,2.1,dt)
    const cruise=Math.hypot(vx,vz)
    const inverse=1/Math.max(.0001,cruise)
    const horizon=Math.max(15,cruise*2.7,Math.min(32,Math.hypot(dx,dz)))
    const ahead=flightEnvelope(this.arena,u.p.x,u.p.z,vx*inverse,vz*inverse,horizon,
      u.p.y+Math.min(0,u.v.y)/2.4)
    const horizontal=Math.min(cruise,ahead.stop,Math.max(Math.hypot(u.v.x,u.v.z)-13*dt,ahead.speed))
    const y=Math.max(target.y+7+u.band+Math.sin(u.orbit*3)*3,ahead.floor+2.6+u.band*.6,
      separationFloor(u,this.units))
    u.v.x=vx*inverse*horizontal
    u.v.z=vz*inverse*horizontal
    u.v.y=damp(u.v.y,clamp(1.38*(y-u.p.y),-12,24),2.4,dt)
    u.p.addScaledVector(u.v,dt)
    u.speed=u.v.length()
    const yaw=Math.atan2(u.p.x-target.x,u.p.z-target.z)
    const lateral=u.v.x*Math.cos(yaw)-u.v.z*Math.sin(yaw)
    bank.set(-.044-.003*u.speed+.0035*u.v.y,yaw,clamp(-lateral*.009,-.16,.16))
    u.q.slerp(attitude.setFromEuler(bank),1-Math.exp(-4.2*dt))
  }

  // `round` is the number of a rifle round. Every third one can be seen.
  launch(unit,p,dir,speed,spread,heavy=false,shooter=unit,round=0){
    if(this.hidden||this.searching||this.player.arrival>0||!this.level||this.shots.length>=64)return
    const range=p.distanceTo(this.player.eye)
    // Project the miss cone onto a disc perpendicular to the shot. At
    // altitude even trained gunners struggle to track a distant flyer.
    if(this.player.flying && (range>36||this.player.eye.y-p.y>14)){
      const air=unit.kind==='helicopter'?.038:heavy?.059:.048
      spread=Math.max(spread,air)*(1+clamp((range-64)/185,0,.4))
    }
    const tangent=vec().crossVectors(dir,Math.abs(dir.y)>.96?FORWARD:UP).normalize()
    const normal=vec().crossVectors(dir,tangent)
    const angle=this.rng()*TAU,radius=spread*Math.sqrt(this.rng())
    const v=dir.clone().addScaledVector(tangent,radius*Math.cos(angle))
      .addScaledVector(normal,radius*Math.sin(angle)).setLength(speed)
    this.shots.push({p:p.clone(),v,life:2.6,heavy,unit,rifle:round>0,dark:round%3>0})
    shooter.lastShot=this.arena.time
    this.arena.emit(heavy?'cannon':round?'rifle':'enemyShot',p.clone(),heavy?4:1,dir)
    return true
  }

  rifle(unit,muzzle,dir,shooter=unit){
    if(unit.hp>0&&this.canEngage(unit.kind,muzzle)){
      this.launch(unit,muzzle,dir,218,unit.kind==='patrol'?.057:.026,false,shooter)
    }
  }

  aim(u,dt){
    const fireCrew=!!RESCUE[u.kind]
    const target=fireCrew?u.site:this.lastKnown
    const time=this.arena.time
    const heavy=u.kind==='tank'
    u.viewDistance=u.p.distanceTo(this.player.eye)
    u.fired=Math.max(0,u.fired-dt*5)
    u.cooldown-=dt
    const speed=heavy?112:191
    const dist=u.p.distanceTo(target)
    const aim=toward.subVectors(target,u.p)
    if(!this.hidden&&!this.searching&&!fireCrew){
      const age=time-(this.seenAt??time)
      if(this.lostAt===undefined&&age<.26)aim.addScaledVector(this.observedVelocity,clamp(dist/speed,0,.8)*.48+age)
      aim.y+=heavy?4.9*(dist/speed)**2-.25:-.23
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
    if(fireCrew||u.kind==='patrol'||u.kind==='truck'||u.cooldown>0||dist<4||!this.canEngage(u.kind,muzzle)){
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
    const blocked=cover(this.arena,muzzle,dir,Math.max(.1,muzzle.distanceTo(target)-.06),u)
    if(blocked){u.cooldown=.205;return}
    if(heavy){
      // Check the actual sightline again at release. A shot arcing over a
      // wall must still be cancelled if the player ducked behind it.
      const line=sight.subVectors(this.player.eye,muzzle)
      const reach=line.length()
      if(reach<1||cover(this.arena,muzzle,line.multiplyScalar(1/reach),reach-.06,u)){
        u.cooldown=.34
        return
      }
      if(!settled){
        u.settleAt=time+settleTime
        this.arena.emit('turretSettle',muzzle.clone(),1,dir)
        return
      }
    }
    if(!this.launch(u,muzzle,dir,speed,heavy?.007:.014,heavy))return
    u.fired=1
    if(heavy)u.cooldown=3.12
    else if(++u.burst<(u.kind==='apc'?3:5))u.cooldown=.14
    else {u.burst=0;u.cooldown=1.6+this.rng()*.7}
  }

  hurt(shot){
    if(this.player.craft){
      if(!this.hidden&&!(this.player.arrival>0))shotAt(this,shot)
      return
    }
    const t=this.arena.time
    if(this.hidden||this.player.arrival>0||t-this.lastHurt<.22)return
    const power=shot.power??(shot.heavy?1.5:shot.rifle?.5:.33)
    // A very strong shield limits incoming damage even at six stars. Only a
    // missile gets through it at once, and there are never many of those.
    const cap=shot.power??Math.min(power,Math.max(0,2.1*(t-this.lastHurt)))
    this.hp=Math.max(0,this.hp-cap)
    this.hit=.54
    this.lastHurt=t
    this.bearing=Math.atan2(-shot.v.x,shot.v.z)
    this.arena.emit('armor',this.player.eye.clone(),power)
    if(this.hp>0)return
    this.disabled=t
    this.hp=100
    this.level=this.points=this.minorDamage=this.warning=0
    for(const m of this.missiles)m.blind=true
    this.searching=this.hadObservers=false
    this.lostAt=undefined
    this.arena.emit('disabled',this.player.eye.clone(),1)
    if(this.arena.held){
      this.arena.physics.hold(this.arena.held,false)
      this.arena.held.body.enableCcd(false)
      this.arena.held=null
    }
    const pad=destination(this.arena,3,96,'air',66)
    if(!relocate(this.arena,this.player,pad))this.player.respawn(this.arena)
    this.player.arrival=4
  }

  advanceShots(dt){
    const center=spare.copy(this.player.eye).addScaledVector(UP,-.38)
    for(let i=this.shots.length-1;i>=0;i--){
      const s=this.shots[i]
      if(s.heavy)s.v.y-=9.81*dt
      const d=s.v.length()*dt,dir=flightDir.copy(s.v).normalize()
      const owner=s.unit.body?s.unit:null
      // Whatever hits the vehicle of the player has found its target.
      const {craft}=this.player,block=(craft?obstacle:cover)(this.arena,s.p,dir,d,owner)
      const sea=waterPoint(s.p,dir,block?.dist??d)
      const miss=closest.subVectors(center,s.p)
      const along=Math.max(0,dir.dot(miss))
      // Wait until the closest approach is actually reached. Early endpoint
      // hits could otherwise penetrate cover in the next simulation step.
      let struck=!!craft&&block?.obj===craft.obj&&!this.hidden
      if(!craft&&along<=d&&!this.hidden&&!this.player.arrival&&(!block||along<block.dist)){
        const distance=miss.addScaledVector(dir,-along).length()
        if(distance<(s.heavy?1.55:.91)){
          // A round skimming the far side of a slab can still pass close
          // to the player. Check the lateral gap before applying armor loss.
          struck=distance<.03||!cover(this.arena,observer.copy(s.p).addScaledVector(dir,along),
            miss.multiplyScalar(1/distance),distance,owner)
        }
      }
      if(struck){
        this.hurt(s)
      }else if(sea){
        this.arena.emit('splash',sea,s.heavy?3.7:.5)
      }else if(block){
        this.arena.emit(s.heavy?'pierce':'spark',block.p,s.heavy?3.5:.32,block.normal)
        if(s.heavy&&this.arena.time>=this.nextBreach&&shellStrike(this.arena,block,dir))
          this.nextBreach=this.arena.time+BREACH_INTERVAL
        if(block.obj?.kind==='bridge')bridgeShot(this.arena,block,s.heavy?'heavy':'light',dir)
      }else{
        s.p.addScaledVector(s.v,dt)
        s.life-=dt
        if(s.life>0)continue
      }
      this.shots.splice(i,1)
    }
  }

  loseControl(u,dir){
    // Drop the autopilot permanently. From here on only momentum, the
    // failing rotor's residual thrust, gravity and contacts move the craft.
    this.arena.activate(u)
    u.failing=true
    u.unpaid=!!this.arena.unpaid
    u.failureAt=this.arena.time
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

  descend(u,dt,t){
    const age=t-u.failureAt
    u.v.copy(u.body.linvel())
    u.speed=u.v.length()
    u.viewDistance=u.p.distanceTo(this.player.eye)
    // Lift follows the tilted rotor and falls with the square of its speed.
    u.rotorPower*=Math.exp(-dt*(.31+.47*(1-u.hp/u.maxHp)))
    if(u.body.isSleeping() || age>13){
      u.crashed=true
      this.damage(u,u.p,u.hp)
      return
    }
    const lift=UP.clone().applyQuaternion(u.q).multiplyScalar(9.81*u.mass*dt*u.rotorPower**2)
    u.body.applyImpulse(lift,true)
    if(t>=u.smokeAt){
      // Keep adjacent plumes connected as the airframe accelerates.
      u.smokeAt=t+clamp(1.05/Math.max(1,u.speed),.031,.105)
      this.arena.emit('exhaust',vec(0,1.3,1.4).applyQuaternion(u.q).add(u.p),1.25-u.hp/u.maxHp*.55,u.v)
    }
    updateUnit(u,dt,t,FORWARD)
    strikeRotor(this.arena,u)
  }

  // The crew of a vehicle that the player takes over is out of the game.
  surrender(u){
    const i=this.units.indexOf(u)
    if(i>=0){
      this.units.splice(i,1)
      this.reserve[u.kind]=this.arena.time+period[u.kind]
    }
    const j=this.parked.indexOf(u)
    if(j>=0)this.parked.splice(j,1)
    // Its wheels may still be on the ramp of the craft that brought it.
    for(const {rolling} of this.arena.landings??[]){
      const k=rolling.indexOf(u)
      if(k>=0)rolling.splice(k,1)
    }
  }
  damage(u,p,amount,dir=UP,contactImpulse=null){
    if(u===this.player.craft?.obj)return strikeCraft(this.arena,this.player,u.submerged?Infinity:amount,p,dir)
    if(!u.military||!u.body||u.hp<=0||amount<=0)return
    // Whoever brought an aircraft down is credited when it finally crashes.
    if(u.failing&&u.unpaid&&!this.arena.unpaid)return blame(this.arena,true,()=>this.damage(u,p,amount,dir,contactImpulse))
    if(u.kind==='fighter'&&!u.crashed){
      wound(this,u,p,amount,dir)
      if(amount>8){
        this.contact={kind:u.kind,p:u.p,hp:u.hp,maxHp:u.maxHp,failing:u.failing,until:this.arena.time+(u.failing?1.55:.59)}
        this.arena.award(u.p,35)
      }
      return
    }
    u.hp=Math.max(0,u.hp-amount)
    const aircraft=u.kind==='helicopter'
    if(aircraft && u.hp>0 && !u.failing)this.loseControl(u,dir)
    if(amount>8){
      const duration=u.hp>0&&!u.failing ? .59 : 1.55
      this.contact={kind:u.kind,p:u.p,hp:u.hp,maxHp:u.maxHp,failing:u.failing,until:this.arena.time+duration}
    }
    if(u.hp>0){
      if(!aircraft&&contactImpulse)deflectUnit(u,contactImpulse,p)
      this.arena.emit('spark',p.clone(),Math.min(amount*.04,3),dir)
      if(amount>8)this.arena.award(u.p,35)
      return
    }
    const t=this.arena.time
    u.military=false
    u.wrecked=u.hit=true
    if(!u.offDuty)this.reserve[u.kind]=t+period[u.kind]
    u.crew=null
    this.arena.activate(u)
    if(!u.failing&&!u.dislodged)u.body.setLinvel(u.v,true)
    u.body.enableCcd(true)
    const away=dir.clone().normalize()
    if(aircraft)away.y=Math.min(away.y,-.32)
    else away.y+=.62
    const impulse=away.multiplyScalar(u.mass*Math.min(15,14*Math.sqrt(2.4/u.mass)))
    const point=p.clone().sub(u.p).clampLength(0,1.3).add(u.p)
    if(!u.crashed)this.arena.kick(u,impulse,point)
    if(aircraft){
      if(!u.failing)u.body.setAngvel(vec(.54,1.42,.86),true)
      if(!u.rotorFrame)rememberRotor(u)
      u.failing=false
      u.lostLift=t
    }
    for(const a of u.full){
      a.color=((a.color&0xfcfcfc)>>>2)+0x110d09
      if(a.mat===MAT.GLOW)a.mat=MAT.PLAIN
    }
    u.parts=u.full
    this.wrecks.push({u,at:t+24,burst:!u.submerged&&!u.landed,airborne:aircraft&&!u.submerged,unpaid:!!this.arena.unpaid})
    if(!this.arena.unpaid)this.arena.score.destroy(u)
    this.arena.award(u.p,RESCUE[u.kind]?150:u.kind==='fighter'?1500:620,'vehicle')
    if(!u.submerged)this.arena.emit('fire',u.p.clone(),u.kind==='tank'?4.2:3,null,u)
  }

  recycle(t,dt){
    advanceWrecks(this,t,dt)
  }

  // Fly on past the player, or straight away from them, and climb.
  depart(u){
    const away=spare.subVectors(u.p,this.player.eye).setY(0)
    if(away.lengthSq()<1)away.set(u.v.x,0,u.v.z+.01)
    u.leaving=away.setLength(HORIZON*1.5).add(u.p).clone().setY(u.p.y+14)
    u.fired=0
  }
  // Returns true once the aircraft is out of the picture.
  flyHome(u,dt,t){
    this.fly(u,dt)
    u.viewDistance=u.p.distanceTo(this.player.eye)
    updateUnit(u,dt,t,FORWARD)
    u.body.setNextKinematicTranslation(u.p)
    u.body.setNextKinematicRotation(u.q)
    if(t<u.reviewAt)return false
    u.reviewAt=t+.5
    return u.viewDistance>HORIZON||u.viewDistance>60&&!inView(this.arena,u.p,u.p.y,u)
  }
  // Back over the bridge. True at its far end, or when nobody can see it.
  driveHome(u,dt,t){
    driveUnit(this.arena,u,dt)
    if(u.route&&givenUp(u.route)){
      u.attempts=(u.attempts||0)+1
      // Then it stays where it is, as an empty vehicle.
      if(u.attempts>ATTEMPTS||!homeward(this.arena,u,true))u.route=null
    }
    u.viewDistance=u.p.distanceTo(this.player.eye)
    updateUnit(u,dt,t,FORWARD)
    if(!u.route){
      this.standDown(u,t)
      this.units.splice(this.units.indexOf(u),1)
      return false
    }
    u.body.setNextKinematicTranslation(u.p)
    u.body.setNextKinematicRotation(u.q)
    return u.route.travel>=u.route.lead
  }
  // The one that nobody would miss: out of the picture, then far away.
  idlest(eye){
    let best=0,rank=-1
    this.parked.forEach((u,i)=>{
      const score=u.p.distanceTo(eye)+(inView(this.arena,u.p,u.p.y+.6,u)?0:1e4)
      if(score>rank){rank=score;best=i}
    })
    return best
  }
  standDown(u,t){
    const eye=this.player.eye
    if(u.p.distanceToSquared(eye)>155*155&&!inView(this.arena,u.p,u.p.y+.6,u)){
      this.arena.remove(u)
      return
    }
    // Keep the chassis in the world and traffic grid, outside the active
    // wave, map markers, sirens and targeting. Debris or a new crater
    // under the wheels can still displace the parked vehicle.
    u.offDuty=u.dislodged=true
    u.route=u.crew=null
    u.fired=u.settle=u.settleAt=0
    if(this.arena.physics.awaken){
      this.arena.activate(u)
      if(!u.stopped)u.body.setLinearDamping(1.7)
    }
    updateUnit(u,0,t,FORWARD)
    u.reviewAt=t+.8
    this.parked.push(u)
    if(this.parked.length>parkedLimit){
      const [spareUnit]=this.parked.splice(this.idlest(eye),1)
      this.arena.remove(spareUnit)
    }
  }

  reviewParked(t){
    const {eye,dir}=this.player
    for(let i=this.parked.length-1;i>=0;i--){
      const u=this.parked[i]
      if(u.hp>0&&u.body){
        if(t<u.reviewAt)continue
        u.reviewAt=t+.5
        const delta=spare.subVectors(u.p,eye)
        const d2=delta.lengthSq()
        if(d2<155*155&&(!dir||delta.dot(dir)>-12)||inView(this.arena,u.p,u.p.y+.6,u)){
          u.parts=d2<65*65?u.full:u.distant
          continue
        }
        this.arena.remove(u)
      }
      // Destroyed vehicles have already transferred to the wreck pool.
      this.parked.splice(i,1)
    }
  }

  step(dt){
    const t=this.arena.time
    this.hit=Math.max(0,this.hit-dt)
    if(t-this.lastHurt>ARMOR_DELAY)this.hp=Math.min(100,this.hp+(this.hidden?24:12)*dt)
    this.updateLevel()
    this.recycle(t,dt)
    this.reviewParked(t)
    tendGarage(this.arena,this.player)
    // Use the same accessible shore as the road planner for retirement.
    // Search, sight and weapons still use the real offshore coordinates.
    const groundTarget=streetTarget(this.lastKnown)
    for(let i=this.units.length-1;i>=0;i--){
      const u=this.units[i]
      if(u.hp<=0||!u.body){this.units.splice(i,1);continue}
      // Its landing craft moves it, see landing-deck.js.
      if(u.aboard){this.aim(u,dt);continue}
      // The time that a unit has had begins in the street of the incident.
      if(!coming(u))u.age+=dt
      if(u.kind==='fighter'){
        if(!flySortie(this,u,dt))continue
        this.arena.remove(u)
        this.units.splice(i,1)
        continue
      }
      if(u.failing){
        this.descend(u,dt,t)
        continue
      }
      if(u.leaving){
        if(!(AIR[u.kind]?this.flyHome(u,dt,t):this.driveHome(u,dt,t)))continue
        this.arena.remove(u)
        this.units.splice(i,1)
        continue
      }
      const rescue=!!RESCUE[u.kind]
      const far=horizontal(u.p,groundTarget)>(this.searching&&this.areaReported?54:112)
      const excess=!waves[this.level].includes(u.kind)
      const dismiss=u.care ? u.care.over : rescue ? t>this.alarm+11&&!coming(u)||u.age>33 :
        (excess&&u.age>6 || u.age>9&&far&&u.kind!=='helicopter')
      // Cut off or boxed in on the way: it turns back, and another one is called.
      const lost=!u.care&&coming(u)&&givenUp(u.route),empty=crewLost(u)
      if(empty||lost||dismiss&&(!this.level||this.hidden||u.p.distanceTo(this.player.eye)>67||u.age>45)){
        if(empty&&(u.kind==='patrol'||u.squad))this.reserve[u.kind]=t+period[u.kind]
        if(u.kind==='helicopter'){
          this.depart(u)
          continue
        }
        // With the crew still aboard it drives out of the city again.
        if(!empty&&!this.arena.crowd?.deployed?.has(u)&&homeward(this.arena,u,lost)){
          u.leaving=true
          continue
        }
        this.standDown(u,t)
        this.units.splice(i,1)
        continue
      }
      if(u.kind==='helicopter')this.fly(u,dt)
      else driveUnit(this.arena,u,dt)
      if(rescue)u.unloadingAt=u.stopped?(u.unloadingAt??t):undefined
      if(u.dislodged){
        // A physically displaced unit can still be hit and crewed. Let
        // the suspension settle upright before the crew can act again.
        u.v.copy(u.body.linvel())
        u.speed=Math.hypot(u.v.x,u.v.z)
        const upright=1-2*(u.q.x*u.q.x+u.q.z*u.q.z)>.83
        const w=u.body.angvel()
        const settled=u.body.isSleeping()||u.v.lengthSq()<.04&&w.x*w.x+w.y*w.y+w.z*w.z<.03
        u.stable=upright&&settled?(u.stable||0)+dt:0
        u.stopped=u.stable>.28
        if(u.stopped)this.aim(u,dt)
        else{
          u.fired=0
          u.settleAt=0
          u.viewDistance=u.p.distanceTo(this.player.eye)
          updateUnit(u,dt,t,FORWARD)
        }
        continue
      }
      this.aim(u,dt)
      u.body.setNextKinematicTranslation(u.p)
      u.body.setNextKinematicRotation(u.q)
    }
    this.medics.step(dt)
    this.reinforcements()
    this.advanceShots(dt)
    advanceMissiles(this,dt)
  }
}

