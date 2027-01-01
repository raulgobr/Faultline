import {vec,quat} from './common.js'
import {MOOD,interrupt} from './crowd-mood.js'
import {newBag} from './medic-gear.js'
import {nearestPatient,lookAfter,release,relieve,TREATED,LOST} from './crew-duty.js'
import {StretcherTeam} from './medic-stretcher.js'
import {ride} from './medic-rider.js'
import {HALF,BEHIND,WIDE,near,sq,lag} from './medic-steps.js'
import {goOut,goOn,exits} from './medic-way.js'
import {rescue} from './wounded.js'
import {above} from './terrain-contact.js'
import {blame} from './score.js'

// One ambulance and its two paramedics, from the first patient to the drive
// home. `phase` and `job` are methods: what the vehicle is about, and what the
// two do while it stands there. They work on one patient at a time, together.
const {TREATING,SHELTERING}=MOOD
const THINK=.45,COVER=2.2,SEATS=2,TURNS=[0,1,-1]
// Metres from the ambulance: as far as it may have to stop from the scene.
export const REACH=62
// The same for somebody who can still walk. Further off they get away without
// help, and with a stretcher inside there is only time for those close by.
const STROLL=44,BRIEF=24
// Seconds for the walk to the doors, and how far from them it may end then.
const ARM_IN_ARM=32,ALMOST=4
// Seconds: the longest stay, a look around before they give up, how long it
// has to be quiet, and how long they put up with the noise.
const STAY=140,LINGER=6,QUIET=4.5,NOISE=35,DUCK=.55
// Seconds until whoever has not got to their door gets in from where they are,
// and those without any way out of this street.
const BOARD=16,STUCK=12
// Seconds on the way without getting a metre further: then they climb out of
// an ambulance that lies on its side, walk the rest if it is less than NEARLY
// metres to whoever needs them most, and give up in one that is held up. And
// the longest that any way may take.
const OVERTURNED=2.5,WALK=8,NEARLY=56,HELD_UP=34,LONGEST=150
// Any more damage than this and they are gone.
const BUMP=6
const CAB=[-1.9,1.9],CAB_Z=-1.75,STEP=HALF+.5
const upright=({q})=>q.x*q.x+q.z*q.z<.12
const spot=vec(),aside=vec(),inverse=quat()

// Grades of an injury are in wounded.js. A graze stops bleeding by itself, and
// somebody who only limps can walk to the ambulance. Police officers and
// firefighters are bandaged between two tasks, and go on with their duty.
const ON_DUTY={patrol:true,engine:true}
export const isGrave=b=>b.injury?.severity>=3
export const needsHelp=b=>(b.role==='civilian'||ON_DUTY[b.role]&&!b.aiming&&!b.jet)&&!b.indoor&&!b.airborne&&!b.carried&&above(b.p)<3&&
  (isGrave(b)||(b.injury&&!b.injury.treated?b.injury.severity>1||b.injury.bleeding>.1:b.limp>.4))

export class Care extends StretcherTeam{
  constructor(medics,u,site){
    super(medics,u)
    this.site=site
    this.hp=u.hp
    this.phase=this.coming
    this.job=this.seek
    this.called=this.began=this.arena.time
    this.next=this.until=this.idle=0
    this.mark=u.p.clone()
    // The person or the sheet they work on, and somebody who walks along.
    this.patient=this.guest=null
    this.aboard=[]
    this.tasks=[{body:null,left:0},{body:null,left:0}]
    this.hiding=this.fled=false
    // Without their vehicle they can help, but take nobody along.
    this.onFoot=false
    this.alarm=this.scared=0
    this.fear=vec()
    // `over`: the drive home has failed, the vehicle can be left standing.
    this.over=this.done=false
    this.fits=b=>needsHelp(b)&&(this.onFoot?!b.injury?.treated:isGrave(b)?!this.full:this.seated<SEATS)&&
      this.within(b)&&this.sees(b.p)
    this.worst=b=>isGrave(b)&&this.fits(b)
  }
  within(b,p=this.u.p){return sq(b.p.x-p.x,b.p.z-p.z)<(isGrave(b)?REACH:this.full?BRIEF:STROLL)**2}
  // Whether it is worth while for somebody who limps to wait for these two. On
  // the way it is the place that counts at which they are going to stop.
  expects(b){
    const {phase,u}=this
    if(phase===this.coming)return this.within(b,u.route?.goal??u.p)
    return phase===this.working&&!this.hiding&&!this.onFoot&&this.seated<SEATS&&this.within(b)
  }
  get seated(){return this.aboard.length-(this.full&&this.rider?1:0)}
  // Nobody sits in it: both are in the street, or do not come back.
  get empty(){
    const {phase,u}=this
    return (phase===this.working||phase===this.boarding)&&!!u.crew?.every(a=>a.dead||a.cells.length>0)
  }

  step(dt,t){
    const {u}=this
    if(!(u.hp>0)||!this.medics.response.units.includes(u))return this.lost()
    // Before anything else, whatever they are about: they may even be hiding.
    this.lostRider()
    this.face()
    this.phase(dt,t)
    this.swing(dt)
    if(this.litter?.rider)ride(this.litter)
    if(this.bags.length)this.carryBags(dt)
  }
  enter(job,t){
    this.job=job
    this.began=t
    this.result=0
    this.letGo()
  }
  letGo(){
    if(this.lead)this.lead.tow=0
    if(this.mate)this.mate.tow=0
  }

  // ---- What the vehicle is about

  coming(dt,t){
    const {u,crowd,mark}=this
    if(sq(u.p.x-mark.x,u.p.z-mark.z)>1){
      mark.copy(u.p)
      this.began=t
    }
    if(u.stopped&&crowd.deployed.has(u))return this.start(t,crowd.people.filter(a=>a.unit===u&&!a.dead))
    if(u.dislodged&&!u.stopped&&t>this.began+OVERTURNED)this.climbOut(t)
    else if(u.route&&!u.stopped&&!u.aboard&&t>this.began+WALK&&t>=this.next)this.walkTheRest(t)
    else if(t>this.began+HELD_UP||t>this.called+LONGEST)this.finish()
  }
  // An abandoned car in the last lane, and no way past it.
  walkTheRest(t){
    const {u,site:{next}}=this
    this.next=t+THINK
    if(!next||sq(next.p.x-u.p.x,next.p.z-u.p.z)>NEARLY**2)return
    u.stopped=true
    u.reversing=false
    u.speed=0
    u.v.set(0,0,0)
    // The planner goes on looking for a way until they are out.
    u.route.staged=t+THINK
  }
  climbOut(t){
    const {u,crowd}=this,places=t<this.next?null:exits(crowd,u)
    this.next=t+THINK
    if(!places)return
    this.onFoot=true
    crowd.deployed.add(u)
    crowd.disembarking.delete(u)
    this.start(t,places.map(p=>crowd.add(p,'ambulance',u)))
  }
  start(t,crew){
    const {u}=this
    u.crew=crew
    this.lead=crew[0]
    this.mate=crew[1]??null
    this.hp=u.hp
    // From now on it stays where it is, even if the street ahead clears.
    if(u.route)u.route.staged=0
    if(!this.onFoot)for(const a of crew){
      const bag=newBag()
      this.bags.push({a,bag,put:0})
      this.medics.gear.push(bag)
    }
    this.phase=this.working
    this.until=t+STAY
    this.enter(this.seek,t)
  }
  struck(){
    const {u}=this
    if(u.hp<this.hp-BUMP||u.crew.length<2||!this.onFoot&&!upright(u))return true
    for(const a of u.crew)if(a.dead||a.injury)return true
    return false
  }
  working(dt,t){
    if(this.struck())this.flee(t)
    else if(t<this.alarm&&this.job!==this.load)this.hide(t)
    else{
      if(this.hiding)this.comeBack(t)
      this.job(dt,t)
    }
  }
  goHome(t){
    this.phase=this.boarding
    this.began=t
    this.letGo()
    if(!this.onFoot&&upright(this.u))return
    const {u,crowd,fear}=this
    for(const a of u.crew)if(!a.dead&&a.unit===u){
      a.goal=null
      crowd.retreat(a,fear)
      if(!this.fled)a.panic=0
    }
    this.finish()
  }
  // Nothing more to do for this ambulance. Response clears it away.
  finish(){
    this.over=true
    this.phase=this.leaving
  }
  boarding(dt,t){
    const {u}=this
    let left=0
    this.open=false
    for(let i=0;i<u.crew.length;i++){
      const a=u.crew[i]
      if(a.dead||a.unit!==u||!a.cells.length)continue
      left++
      const g=a===this.lead?this.leadGoal:this.mateGoal
      this.go(g,this.at(CAB[i],CAB_Z),this.fled?4:2.7,.4)
      if(near(a,g)||t>this.began+BOARD)this.climbIn(a,dt)
    }
    if(left||this.angle>.02)return
    if(!u.crew.some(a=>!a.dead))return this.finish()
    this.packUp()
    this.phase=this.leaving
    this.began=t
    if(!goOut(this.arena,u))this.over=true
  }
  leaving(dt,t){
    const {u}=this
    if(u.leaving||this.over)return
    if(u.speed>.3)this.began=t
    this.over=t>this.began+STUCK||u.stopped&&!goOn(this.arena,u)
  }
  // Shot to pieces, or left behind. Whoever has wrecked it answers for those inside.
  lost(){
    const {u,arena,crowd}=this
    if(!(u.hp>0))blame(arena,u.unpaid??arena.disasters?.upsets,()=>{
      for(const b of this.aboard)if(!b.dead){
        if(b.cells.length)crowd.kill(b,null,2)
        else{
          b.dead=true
          arena.score?.casualty?.(b)
        }
      }
    })
    this.lostRider()
    this.leaveAlone()
    this.sendAway()
    this.packUp()
    this.letGo()
    for(const a of [this.lead,this.mate])if(a)a.goal=null
    this.done=true
  }

  // ---- What the two do

  // The badly hurt first, then the nearest one. With somebody aboard they do
  // not wait for anything else. Otherwise they see to the dead, and collect
  // who was covered before.
  seek(dt,t){
    if(t<this.next)return
    this.next=t+THINK
    const {medics,lead,u,crowd}=this
    if(t<this.until){
      const b=!this.full&&nearestPatient(crowd,lead.p,REACH,this.worst)||nearestPatient(crowd,lead.p,REACH,this.fits)
      if(b){
        interrupt(lead)
        lookAfter(lead,b)
        lead.patience+=lead.p.distanceTo(b.p)*.25
        b.transient=undefined
        return this.workOn(b,this.tend,t)
      }
      if(!this.full&&!this.aboard.length){
        const stray=!this.onFoot&&medics.takeStray(u.p,REACH)
        if(stray){
          this.litter=stray.litter
          this.rider=stray.rider
          this.lostRider()
          return this.enter(this.gather,t)
        }
        if(this.nextBody(0)){this.nextBody(1);return this.enter(this.veil,t)}
        const sheet=!this.onFoot&&medics.nearestSheet(u.p,REACH)
        if(sheet)return this.workOn(sheet,this.fetch,t)
      }
    }
    this.stand(lead,this.leadGoal)
    this.stand(this.mate,this.mateGoal)
    if(this.aboard.length||this.full||(this.idle+=THINK)>LINGER){
      this.site.served=true
      this.goHome(t)
    }
  }
  workOn(patient,job,t){
    this.idle=0
    this.patient=patient
    this.enter(job,t)
  }
  // The first one kneels down beside them, see steer(), the other one opposite.
  tend(dt,t){
    const {lead,patient:b,crowd}=this
    // Whoever is frightened gets up and runs, and the crowd parts the two.
    if(this.result===LOST||b.dead||!this.result&&lead.partner!==b){
      this.patient=null
      if(lead.partner)release(lead)
      return this.enter(this.seek,t)
    }
    this.go(this.mateGoal,this.opposite(b),3.7,.3,TREATING,b.p)
    if(this.result!==TREATED)return
    rescue(crowd,b)
    if(isGrave(b)&&!this.onFoot){
      // Nobody gets up while the stretcher is on its way.
      b.carried=true
      return this.enter(this.fetch,t)
    }
    relieve(b)
    release(lead)
    this.patient=null
    if(this.onFoot||ON_DUTY[b.role])return this.enter(this.seek,t)
    this.invite(b)
    this.enter(this.walk,t)
  }
  // Across from the first one, or at one end of whoever lies against a wall.
  opposite(b){
    const {lead}=this,x=b.p.x-lead.p.x||.01,z=b.p.z-lead.p.z
    for(const turn of TURNS){
      aside.set(turn?-z*turn:x,0,turn?x*turn:z).setLength(.85).add(b.p)
      if(this.free(aside))break
    }
    return aside
  }
  // They come along, so for a while they walk like one of the crew.
  invite(b){
    const {lead}=this
    Object.assign(b,{role:'ambulance',unit:this.u,panic:0,exit:null,spot:null,crossing:false,signalWait:false,
      escort:lead,grip:-1})
    lead.escort=b
    lead.grip=1
    this.guest=b
  }
  walk(dt,t){
    const {guest:b,lead,mate,u}=this
    if(!b||b.dead||b.unit!==u||!b.cells.length){
      this.guest=lead.escort=null
      return this.enter(this.seek,t)
    }
    this.go(this.mateGoal,this.at(1.5,BEHIND),3.7,.35)
    if(near(mate,this.mateGoal)||t>this.began+9)this.open=true
    this.go(this.guestGoal,this.at(0,STEP),1.8,.35)
    // The helper is on the right, where the arms of the two poses meet.
    const {x,z}=b.face,on=lag(b.speed)
    this.go(this.leadGoal,spot.set(b.p.x-z*.5+x*on,0,b.p.z+x*.5+z*on),2.6,.05)
    const late=t>this.began+ARM_IN_ARM
    if(!late&&(!near(b,this.guestGoal)||this.angle<WIDE-.2))return
    // Nobody gets in from the other end of the street.
    if(late&&sq(b.p.x-this.guestGoal.p.x,b.p.z-this.guestGoal.p.z)>ALMOST**2){
      this.sendAway()
      b.panic=0
      return this.enter(this.seek,t)
    }
    if(!this.climbIn(b,dt))return
    b.escort=lead.escort=this.guest=null
    this.aboard.push(b)
    this.arena.score?.rescue?.(b)
    this.enter(this.seek,t)
  }

  // The dead get a sheet. Each of the two sees to one of them.
  nextBody(i){
    const other=this.tasks[1-i].body
    const body=this.medics.nearestBody((i?this.mate:this.lead).p,this.u.p,REACH,other)
    this.tasks[i].body=body
    this.tasks[i].left=COVER
    if(body)this.idle=0
    return body
  }
  veil(dt,t){
    let busy=false
    for(let i=0;i<2;i++){
      const task=this.tasks[i],a=i?this.mate:this.lead,g=i?this.mateGoal:this.leadGoal
      if(task.body&&!this.crowd.people.includes(task.body))task.body=null
      if(!task.body)continue
      const {p}=task.body
      busy=true
      aside.set(a.p.x-p.x,0,a.p.z-p.z)
      if(aside.lengthSq()<.01)aside.set(1,0,0)
      this.go(g,aside.setLength(.8).add(p),3.6,.2,TREATING,p)
      if(!near(a,g)&&t<this.began+16)continue
      if((task.left-=dt)>0)continue
      this.medics.cover(task.body)
      task.body=null
    }
    if(!busy||t>this.began+22)this.enter(this.seek,t)
  }

  // ---- Danger

  scare(p,reach,t){
    const r=reach*reach,{u,lead,mate}=this
    if(sq(p.x-u.p.x,p.z-u.p.z)>r&&!(lead&&sq(p.x-lead.p.x,p.z-lead.p.z)<r)&&
      !(mate&&sq(p.x-mate.p.x,p.z-mate.p.z)<r))return
    this.alarm=t+QUIET
    this.fear.copy(p)
  }
  // Duck at first, then run for it: behind the ambulance, or away if whatever
  // happens is too close to that.
  hide(t){
    const {fear,u,crowd}=this
    if(!this.hiding){
      this.hiding=true
      this.scared=t
      this.letGo()
      if(this.job===this.tend)this.leaveAlone()
      this.sendAway()
    }
    if(t>this.scared+NOISE)return this.flee(t)
    const local=spot.subVectors(fear,u.p).applyQuaternion(inverse.copy(this.frame).invert())
    const side=local.x>0?-1:1,open=local.lengthSq()<15**2||!!crowd.danger?.strip(u.p.x,u.p.z)
    for(let i=0;i<2;i++){
      const a=i?this.mate:this.lead,g=i?this.mateGoal:this.leadGoal
      if(t<this.scared+DUCK){this.go(g,a.p,0,9,SHELTERING,fear);continue}
      if(open){
        aside.set(a.p.x-fear.x,0,a.p.z-fear.z)
        if(aside.lengthSq()<.01)aside.set(i?1:-1,0,0)
        const far=aside.lengthSq()>38**2
        this.go(g,far?a.p:aside.setLength(9).add(a.p),4,far?9:.4,SHELTERING,fear)
      }else this.go(g,this.at(side*1.85,i?1.3:-.5),4,.4,SHELTERING,fear)
    }
  }
  comeBack(t){
    this.hiding=false
    this.until+=t-this.scared
    interrupt(this.lead)
    interrupt(this.mate)
    this.tasks[0].body=this.tasks[1].body=null
    if(this.litter&&!this.stowed)this.enter(this.gather,t)
    else if(this.patient&&!this.given(this.patient))this.enter(this.fetch,t)
    else this.giveUp(t)
  }
  // Somebody shoots at them, or it never gets quiet.
  flee(t){
    this.fled=true
    this.hiding=false
    this.leaveAlone()
    this.sendAway()
    if(this.litter&&!this.stowed)this.strand()
    this.medics.shun(this.u.p,t)
    this.goHome(t)
  }
  // Whoever was on the way to the ambulance looks after themselves again.
  sendAway(){
    const {guest:b,crowd}=this
    if(!b)return
    b.escort=b.goal=this.lead.escort=this.guest=null
    if(!b.dead&&b.cells.length)crowd.retreat(b,this.fear)
  }

  // ---- Small things that several jobs need

  // Rescued by somebody else, dead, or gone.
  given(b){return !b||(b.shroud?!this.medics.sheets.includes(b):b.dead||!b.cells.length)}
  leaveAlone(){
    const {lead,patient:b}=this
    if(lead?.partner)release(lead)
    if(b?.carried===true)b.carried=null
    this.patient=null
  }
  giveUp(t){
    this.leaveAlone()
    this.enter(this.litter&&!this.stowed?this.gather:this.seek,t)
  }
  // The first one stays with a patient, and walks ahead to one of the dead.
  attend(b){
    const {lead,leadGoal}=this
    if(!b.shroud){
      this.go(leadGoal,lead.p,0,9,TREATING,b.p)
      return
    }
    aside.set(lead.p.x-b.p.x,0,lead.p.z-b.p.z)
    if(aside.lengthSq()<.01)aside.set(1,0,0)
    this.go(leadGoal,aside.setLength(.9).add(b.p),2.8,.3,this.job===this.lift?TREATING:0,b.p)
  }
  // The doors are shut on whoever lies inside.
  packUp(){
    if(this.litter){
      if(this.stowed){
        if(this.litter.rider)this.leaveStreet(this.litter.rider)
        this.medics.drop(this.litter.deck,this.litter.legs)
      }else this.strand()
    }
    for(const {bag} of this.bags)this.medics.drop(bag)
    this.bags.length=0
    this.litter=this.rider=null
  }
}
