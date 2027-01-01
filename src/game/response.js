import {Euler} from 'three'
import {vec,quat,rot,seeded,PITCH,clamp,damp,FORWARD,ARMOR_DELAY} from './common.js'
import {buildUnit,updateUnit} from './fleet.js'
import {arrive,headstart,homeward,givenUp,driveUnit,streetAccess,streetTarget} from './dispatch.js'
import {openStations} from './stations.js'
import {flightEnvelope,adjustOrbit,separationFloor} from './flight.js'
import {fireReachable} from './fire-access.js'
import {cover,flyIn} from './spawn-sight.js'
import {tendGarage} from './garage.js'
import {enter,flySortie} from './sortie.js'
import {advanceMissiles,upset} from './missiles.js'
import {advanceWrecks} from './unit-wrecks.js'
import {wreckShapes} from './fighter-wreck.js'
import {escorted,heldOut,nextOfConvoy,roomForSquad} from './army-arrival.js'
import {Medics} from './medics.js'
import {FIRES_FROM} from './threat.js'
import {difficultyOf} from './difficulty.js'
import {giveAway,lightUp,lostWords,sightRange} from './visibility.js'
import {Command} from './command.js'
import {StarReasons} from './star-reasons.js'
import {Lifelines} from './lifelines.js'
import {AIR,VISION,Disguise,Witness,coming,rangeOf,sighted} from './response-sight.js'
import {GOLIATH,RATINGS,TOP,callNext,dueAt,lastAct} from './response-stars.js'
import {RESCUE,launch,rifle,aim,hurt,advanceShots} from './response-fire.js'
import {period,loseControl,descend,surrender,damage} from './response-losses.js'
import {depart,flyHome,driveHome,idlest,standDown,reviewParked} from './response-withdraw.js'

// Each new building is a separate incident. Subsequent shears of the
// same tower add only newly lost floors. An arcade combo never changes this.
const severity={
  tower:125,floors:3,bridge:160,traffic:14,tanker:42,patrol:38,apc:65,engine:35,tank:93,helicopter:80,fighter:120,boat:55,
  truck:70,ambulance:35,works:30,landing:90,petrol:90,structure:75,crane:90,tankfarm:90,train:45,aircraft:95,reactor:2600,
  civilian:9,officer:17,trooper:17,firefighter:13,medic:13
}
const labels=['','Patrol dispatched','Police backup','Military support','Tank division','Army deployed','F-16 air strike','Goliath deployed']
const health={patrol:75,engine:95,helicopter:125,apc:160,tank:240,fighter:110,truck:130,ambulance:85,works:70}
// The star from which on each of them may fire. The police always may.
const ENLISTED={helicopter:3,apc:3,tank:4,truck:5,fighter:6}
// Inbound units are already in the wave, including those on a landing craft.
// A craft carrying a crew back out can still try a different slip.
const onDuty=u=>u.hp>0&&!u.offDuty&&(!u.leaving||u.aboard&&!u.recalled)

function reinforcementOrder(target,streets){
  if(target.y>24)return ['helicopter','apc','truck','patrol','tank']
  if(!streets.open)return ['helicopter','patrol','apc','truck','tank']
  if(!streets.wide)return ['patrol','helicopter','apc','truck','tank']
  if(target.y>12)return ['apc','truck','helicopter','tank','patrol']
  if(streets.wide>1)return ['tank','patrol','apc','truck','helicopter']
  return ['patrol','apc','truck','tank','helicopter']
}

const guns=new Set(['shoot','auto','shotgun']),weapons=new Set([...guns,'throw','well','meteor','cutterPulse','melee'])
const horizontal=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
// A star does not fade while the first ones are on their way, for this long.
const EXPECTED=75,WELCOME=11
const spare=vec(),sight=vec()
const bank=new Euler(0,0,0,'YXZ'),attitude=quat()
// Aircraft hurry to the scene and home again.
const TRANSIT=36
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
// Seconds between the last confirmed sighting and the first fading star, and from
// each star to the next.
const SIGHT_COOLDOWN=9

// Each star adds active units. Heat tracks physical damage before the arcade
// combo multiplier, so one long combo cannot skip every response tier.
export class Response {
  constructor(arena,player){
    this.arena=arena
    this.profile=difficultyOf(arena.difficulty,arena.tour)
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
    // Somebody would see the player by day, and what the radio says about it.
    this.veiled=false
    this.lostIn=''
    this.since=this.starAt=this.minorDamage=this.faded=0
    this.called=this.calledAt=0  // the star that a meteor has called, and when
    this.reasons=new StarReasons()
    // `share` is less for what nobody lived in, see score.js.
    arena.score.onIncident=(kind,n,share=1)=>this.report((severity[kind]||0)*n*share,kind,n)
    this.witness=new Witness(this)
    this.disguise=new Disguise(this)
    this.medics=new Medics(this)
    // A fire that every engine goes to first, {life,p,until}.
    this.urgent=null
    this.command=new Command(arena)
    this.lines=new Lifelines(arena)
  }

  get hidden(){return this.player.vanished}
  // The level that the sandbox holds, or -1 in the ordinary game, see rules.js.
  get fixed(){return Math.min(this.arena.rules?.stars??-1,GOLIATH)}
  // The level that stays as it is, by the sandbox or in the last act, or -1.
  get held(){return this.fixed<0&&lastAct(this.arena)?GOLIATH:this.fixed}
  get targetLevel(){
    if(this.held>=0)return this.held
    let target=this.level
    while(target<TOP && this.points>=RATINGS[target+1])target++
    return target
  }
  get pending(){
    return this.hidden||this.searching ? 0 : this.targetLevel-this.level
  }
  // Ground units can start the trip shortly before the next star.
  get dispatchLevel(){
    const early=this.pending>0&&this.advance-this.arena.time<headstart(this.arena)&&this.arena.bridges?.length
    return this.level+(early?1:0)
  }
  // Whether one of them has the player in sight at this moment. Nobody does before the
  // first of them has arrived, and behind the next corner nobody does either.
  get watched(){
    return !!this.level&&!this.hidden&&this.hadObservers&&!this.searching&&this.lostAt===undefined
  }
  get label(){
    if(!this.level)return this.points>0?this.witness.seen?'Report pending':'Nobody saw you yet':''
    if(this.incoming<Infinity)return 'Missile incoming'
    if(this.searching)return this.disguise.on?'In disguise':this.areaReported?'Search expanding':this.lostIn||'Searching'
    // The seventh may be there before the machine, and with fixed stars after it as well.
    const level=this.level===GOLIATH&&!this.arena.boss?.alive?TOP:this.level
    return this.lines.cause(level,this.profile.waves[level].counts)||labels[level]
  }

  // Why the latest star has come, in two or three words, and when that was. Held stars
  // have no reason, even if the player had earned just as many.
  get reason(){return this.level&&this.fixed<0?this.reasons.text:''}
  get reasonAt(){return this.reason?this.reasons.at:-Infinity}
  // Seconds until the last star is gone if nobody sees the player until then. Infinity
  // while they see him, and without a star. It only begins with the search: in the
  // moments before, behind every corner, nobody has lost him yet.
  get unseen(){
    if(!this.searching||!this.level||this.hidden||this.held>=0)return Infinity
    return (Math.max(0,this.coolAt-this.arena.time)+(this.level-1)*SIGHT_COOLDOWN)/this.lines.haste(this.player.eye)
  }

  // The first call of a run would build its vehicle and run the whole search
  // for the first time within a single step. Do both once while the game loads.
  rehearse(){
    for(const kind of Object.keys(health))this.spare[kind]=buildUnit(kind)
    wreckShapes()
    if(!this.arena.objects?.length)return
    openStations(this.arena)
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
    if(kind==='blast'&&p)lightUp(this.arena,p,this.player.eye)
    if(kind==='blast'||kind==='fire'||kind==='collapse'){
      if(kind!=='blast'||size>=5){
        this.fireSite=p.clone()
        this.fireReport=kind!=='fire'
        this.alarm=t+11
      }
    }
    this.disguise.event(kind,p,size,weapons.has(kind))
    if(this.hidden || t-this.disabled<3)return
    if(weapons.has(kind)){
      giveAway(this.arena)
      if(this.searching)this.acquire()
      else this.remember()
      // Firing reveals your location and warrants a patrol. Shooting
      // into the sky cannot accumulate a military response.
      this.report(0,guns.has(kind)?'shots':'damage')
      if(kind==='meteor')callNext(this)
    }else if(kind==='hit'&&!this.searching){
      // Small hits can help a report along, but windows and cosmetic
      // damage alone can never escalate past the first star.
      const raw=size/Math.max(1,this.arena.score.multiplier)
      const amount=Math.max(0,Math.min(3,raw/600,65-this.minorDamage))
      this.minorDamage+=amount
      this.report(amount,'damage')
    }
  }

  schedule(){this.advance=dueAt(this)}

  // `n` of a `kind`, for the words that go with the next star, see star-reasons.js.
  report(amount,kind='',n=1){
    const t=this.arena.time
    if(this.hidden||this.searching||this.arena.unpaid||t-this.disabled<3||this.arena.score.ended||this.fixed>=0)return
    if(!this.points){
      this.since=t
      this.remember()
      this.forget()
      this.witness.ask()
    }
    this.reasons.add(kind,n,amount)
    this.points=Math.min(4500,Math.max(1,this.points+amount))
    this.schedule()
    this.lastAct=t
    this.coolAt=t+17
  }

  // The army has played its last card and falls back to this many stars.
  stoodDown(level){
    if(this.level<=level)return
    const t=this.arena.time
    this.level=level
    this.points=RATINGS[level]
    this.minorDamage=this.warning=0
    this.since=this.starAt=t
    this.forget()
    this.schedule()
    this.coolAt=t+17
  }
  // Why the present star has come, and what has called the next one.
  forget(){
    this.reasons.clear()
    this.called=0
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
    this.lostIn=''
    this.reveal=t
    this.observe=t+2.6
    // An arrival can be reported to the nearest block. Capture that one
    // event now so moving after it cannot redirect a later search.
    this.areaHint=!hidden&&p?vec(Math.round(p.x/PITCH)*PITCH,Math.round(p.y/35)*35,Math.round(p.z/PITCH)*PITCH):null
    // Freeze the current stars through map use and vanishing. A search
    // starts from the old coordinates even if the player crossed the island.
    // Preserve earned reports along with the stars. A hidden player
    // cannot generate new identification from a delayed impact.
    // The very first report goes on all the same: whoever hops from tower to
    // tower by map would never have a star, and nothing to lose. If it has been
    // due for long, there is still time for the three beeps.
    if(this.level)this.since=t
    else this.starAt=Math.max(this.starAt,t+3)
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

  rangeOf(kind,unit=null){return rangeOf(this,kind,unit)}
  sighted(){return sighted(this)}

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
      if(this.lostAt===undefined){
        this.lostAt=t
        this.lostIn=this.veiled?lostWords(this.arena,this.player.eye):''
      }
      // Without their radio nobody passes on where he has just been.
      if(this.command?.radio!==false&&(t-this.lostAt)*this.lines.haste(this.player.eye)<2.4)return
      this.searching=true
      this.areaReported=false
      this.areaHint=null
      this.warning=0
      this.reveal=t
      this.coolAt=Math.max(this.coolAt||0,t+17)
    }
    // Only reports about somebody who got away can wait for the television mast, never
    // those about somebody who reappears. Without the fort nobody collects any of them.
    if(!this.areaReported&&t-this.reveal>=6&&!this.lines.dead('command')&&!(this.lostAt!==undefined&&this.command.silent)){
      this.areaReported=true
      if(this.areaHint)this.lastKnown.copy(this.areaHint)
    }
  }

  // Without a report and without a countdown. `cause` names it, see star-reasons.js.
  fix(level,cause='reactor'){
    const rises=level>this.level
    this.level=level
    this.points=RATINGS[level]
    this.warning=0
    this.since=this.starAt=this.arena.time
    this.coolAt=this.since+17
    this.forget()
    this.schedule()
    this.remember()
    // Nothing has caused stars that the sandbox holds. In the ordinary game a reactor or the
    // last act brings them all at once, and by then most players are out of sight.
    if(this.fixed<0&&rises)this.reasons.explain(this.since,cause)
    if(rises)this.arena.emit('alert',this.player.eye.clone(),level)
    if(level)return
    this.hadObservers=this.searching=false
    this.lostAt=undefined
  }
  updateLevel(){
    const t=this.arena.time,passed=t-this.faded
    this.faded=t
    if(this.wasHidden!==!!this.hidden)this.phase(!!this.hidden)
    if(this.hidden)return
    // In a dark block and in a fallen district the end of the search comes closer by more
    // than the clock.
    if(this.searching)this.coolAt-=passed*(this.lines.haste(this.player.eye)-1)
    const {held}=this
    if(held>=0&&held!==this.level&&t-this.disabled>=3)this.fix(held,'act')
    if(this.level)this.search(t)
    else if(this.points)this.witness.step()
    // It neither rises nor fades.
    if(held>=0)return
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
      this.since=this.starAt=t
      this.reasons.explain(t,this.called===this.level?'meteor':'')
      this.schedule()
      this.coolAt=t+17
      this.arena.emit('alert',this.player.eye.clone(),this.level)
    }else if(t>=this.coolAt && this.level){
      this.warning=0
      this.level--
      this.points=RATINGS[this.level]
      this.minorDamage=0
      this.since=this.starAt=t
      this.forget()
      this.schedule()
      this.coolAt=t+SIGHT_COOLDOWN
      if(!this.level){
        this.hadObservers=this.searching=false
        this.lostAt=undefined
      }
    }
  }

  canEngage(kind,origin,unit=null){
    if(this.hidden||this.searching||this.lostAt!==undefined||this.arena.time<this.reactAt||
      this.player.arrival>0||!this.level)return false
    const eye=this.player.eye
    if(kind==='patrol'&&eye.y-origin.y>=12)return false
    // Nobody fires at what he cannot make out himself, whatever the radio says.
    const d=eye.distanceTo(origin),reach=FIRES_FROM[kind]??0
    return this.level>=(ENLISTED[kind]??1)&&d<reach&&d<sightRange(this.arena,eye,Math.max(reach,VISION[kind]??0),unit)
  }


  canWait(kind){
    const t=this.arena.time,call=this.calls[kind]
    const since=call&&t-call.last<LAPSED?call.since:t
    this.calls[kind]={since,last:t}
    return t-since<PATIENCE
  }
  // Keep the first arrivals when the player lowers difficulty. Jets can peel
  // off immediately. Drivers wait until their wheels are clear of the ramp.
  updateDifficulty(){
    const profile=difficultyOf(this.arena.difficulty,this.arena.tour),previous=this.profile
    if(profile===previous)return profile
    this.profile=profile
    if(profile.patrol>previous.patrol)return profile
    const {counts}=profile.waves[this.dispatchLevel]
    const remaining={patrol:counts.patrol??profile.patrol,tank:counts.tank??profile.tank,fighter:counts.fighter??profile.fighter}
    for(const u of this.units){
      if(!(u.kind in remaining)||!onDuty(u)||--remaining[u.kind]>=0)continue
      u.leaving=true
      u.fired=0
      if(u.kind==='fighter')u.phase='home'
      else u.recalled=true
    }
    return profile
  }
  deploy(kind,target,fire=null){
    // Nobody drives to where a reactor is about to go up, or has done so.
    if(!AIR[kind]&&this.arena.reactor?.closed(target))return null
    // Cover direct calls as well as dispatch, before reserving a road or deck.
    const limit=this.updateDifficulty()[kind]
    if(limit){
      let count=0
      for(const u of this.units)if(u.kind===kind&&onDuty(u)&&++count>=limit)return null
    }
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
    }else if(this.drive(u,target,n,fire)===false){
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

  drive(u,target,n,fire){
    const go=()=>arrive(this.arena,u,target,this.convoy?.calling?this.convoy.sequence:n,fire,this.canWait(u.kind))
    const sent=go()
    return sent===false&&this.lines.dare(u)?go():sent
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
    // There are two engines for all of Breakwater. While both are at the reactor or in
    // the woods, a house in the city burns on.
    const first=this.urgent?.until>t?this.urgent:null
    if(first)fires.unshift(first)
    const fire=crews.length<2&&fires.find(f=>!tried.has(f.p)&&(f===first||!crews.some(u=>coversFire(u,f,t))))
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
    // Nobody drives into a flooded city. Helicopters keep coming.
    const t=this.arena.time,flooded=!!this.arena.flood?.active,profile=this.updateDifficulty()
    this.searched=!this.searched&&!flooded&&(this.medics.call(t)||this.callEngine(t))
    if(this.searched)return
    const level=this.dispatchLevel,early=level>this.level
    if(this.hidden||!level||t<this.dispatch)return
    const wave=profile.waves[level]
    const active=this.strength,eligible=this.eligible
    active.apc=active.patrol=active.helicopter=active.tank=active.fighter=active.truck=eligible.length=0
    active.truck=heldOut(this.arena.crowd)
    let total=0
    for(const u of this.units)if(onDuty(u)&&!RESCUE[u.kind]&&!u.escort){
      active[u.kind]++
      total++
    }
    // A previous tier can still have units withdrawing. Never refill a
    // type at the expense of the current tier's total strength limit.
    if(total>=wave.total)return
    const storm=this.arena.weather?.storm>.5
    for(const [kind,count] of wave.slots){
      if(early&&AIR[kind]||kind==='truck'&&!roomForSquad(this.arena.crowd))continue
      // In a storm no helicopter takes off. Those in the air go on.
      if(flooded&&!AIR[kind]||storm&&kind==='helicopter')continue
      const lead=this.arena.bridges?.length&&!AIR[kind]?headstart(this.arena):0
      if(active[kind]<this.lines.left(kind,count)&&!(t<this.reserve[kind]-lead)&&!(AIR[kind]&&this.command.late(kind,t)))eligible.push(kind)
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
    this.dispatch=t+(u?profile.interval:.46)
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
    // Whoever flies away from them is followed in a hurry.
    const k=Math.min(1,(u.inbound||u.leaving||this.player.craft?.wings&&left>60?TRANSIT:20)/Math.max(1,left))*.99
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

  launch(unit,p,dir,speed,spread,heavy,shooter,round){return launch(this,unit,p,dir,speed,spread,heavy,shooter,round)}
  rifle(unit,muzzle,dir,shooter){rifle(this,unit,muzzle,dir,shooter)}
  aim(u,dt){aim(this,u,dt)}
  hurt(shot){hurt(this,shot)}
  advanceShots(dt){advanceShots(this,dt)}
  loseControl(u,dir){loseControl(this,u,dir)}
  descend(u,dt,t){descend(this,u,dt,t)}
  surrender(u){surrender(this,u)}
  damage(u,p,amount,dir,contactImpulse){return damage(this,u,p,amount,dir,contactImpulse)}

  recycle(t,dt){
    advanceWrecks(this,t,dt)
  }

  depart(u){depart(this,u)}
  flyHome(u,dt,t){return flyHome(this,u,dt,t)}
  driveHome(u,dt,t){return driveHome(this,u,dt,t)}
  idlest(eye){return idlest(this,eye)}
  standDown(u,t){standDown(this,u,t)}
  reviewParked(t){reviewParked(this,t)}

  step(dt){
    const t=this.arena.time,profile=this.updateDifficulty()
    this.hit=Math.max(0,this.hit-dt)
    if(t-this.lastHurt>ARMOR_DELAY)this.hp=Math.min(100,this.hp+(this.hidden?24:12)*(this.arena.perks?.repair??1)*dt)
    this.command.step()
    this.lines.step()
    this.updateLevel()
    this.recycle(t,dt)
    this.reviewParked(t)
    tendGarage(this.arena,this.player)
    // Use the same accessible shore as the road planner for retirement.
    // Search, sight and weapons still use the real offshore coordinates.
    const groundTarget=streetTarget(this.lastKnown,this.arena.areas)
    for(let i=this.units.length-1;i>=0;i--){
      const u=this.units[i]
      if(u.hp<=0||!u.body){this.units.splice(i,1);continue}
      // Its landing craft moves it, see landing-deck.js.
      if(u.aboard){
        if(!u.leaving)this.aim(u,dt)
        continue
      }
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
      const excess=!profile.waves[this.level].counts[u.kind]
      const dismiss=u.care ? u.care.over : rescue ? t>this.alarm+11&&!coming(u)||u.age>(this.arena.blaze?.holds(u.p)?240:33) :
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
