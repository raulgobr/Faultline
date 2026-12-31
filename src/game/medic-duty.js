import {vec,quat,UP,clamp} from './common.js'
import {MOOD,begin,interrupt} from './crowd-mood.js'
import {pavement} from './crowd-routing.js'
import {FLOOR,BAY} from './ambulance.js'
import {Litter,newBag,RAISED,LOWERED,LENGTH} from './medic-gear.js'
import {nearestPatient,lookAfter,treat,release,relieve,TREATED,LOST} from './crew-duty.js'
import {goOut,goOn} from './medic-way.js'

// One ambulance and its two paramedics, from the first patient to the drive
// home. `phase` and `job` are methods: what the vehicle is about, and what the
// two do while it stands there. They work on one patient at a time, together.
const {TREATING,SHELTERING}=MOOD
const THINK=.45,REACH=44,CARE=5.5,RUN=3.9,COVER=2.2,SEATS=2
// Seconds: the longest stay, a look around before they give up, how long it
// has to be quiet, and how long they put up with the noise.
const STAY=140,LINGER=6,QUIET=4.5,NOISE=35,DUCK=.55
// Any more damage than this and they are gone.
const BUMP=6
// Metres in the frame of the ambulance: x to its right, z to the rear.
const HALF=3.3,STEP=HALF+.5,BEHIND=HALF+1.15,OUT=HALF+LENGTH+.5,CAB=[-1.9,1.9],CAB_Z=-1.75
const WIDE=1.92,SWING=2.6
const GRIP=.3 // from the end of the stretcher to whoever pulls it
const RIGHT=vec(1,0,0)
const WALL={tower:true,ruin:true,ground:true}
const spot=vec(),aside=vec(),from=vec(),ahead=vec(),inverse=quat()
const sq=(x,z)=>x*x+z*z
const smooth=t=>t*t*(3-2*t)

// Somebody who cannot walk. Until they are looked after they stay down.
export const isGrave=b=>b.injury?!!(b.injury.down||b.injury.severity>=.5):b.limp>=.7
export const needsHelp=b=>b.role==='civilian'&&!b.indoor&&!b.airborne&&b.p.y<3&&
  (b.limp>.4||b.down>1||!!b.injury&&(b.injury.down||b.injury.severity>0||b.injury.bleeding>0))
const stayDown=b=>{
  b.wait=1
  if(b.injury){
    b.injury.pause=Math.max(b.injury.pause,1)
    b.injury.remaining=Math.max(b.injury.remaining,2)
  }else b.down=Math.max(b.down,2)
}

const goal=()=>({p:vec(),pace:0,near:.3,act:0,look:vec(),touch:false})
const near=(a,g,more=.12)=>sq(a.p.x-g.p.x,a.p.z-g.p.z)<(g.near+more)**2

export class Care{
  constructor(medics,u,site){
    this.medics=medics
    this.arena=medics.arena
    this.u=u
    this.site=site
    this.hp=u.hp
    this.phase=this.coming
    this.job=this.seek
    this.began=this.next=this.until=this.idle=0
    this.lead=this.mate=null
    this.leadGoal=goal()
    this.mateGoal=goal()
    this.guestGoal=goal()
    // The person or the sheet they work on, somebody who walks along, and who
    // lies on the stretcher.
    this.patient=this.guest=this.rider=null
    this.result=0
    this.aboard=[]
    this.litter=null
    this.stowed=this.full=false
    this.slide=0
    this.park=vec()
    this.tasks=[{body:null,left:0},{body:null,left:0}]
    this.bags=[]
    this.open=this.hiding=this.fled=false
    this.angle=this.alarm=this.scared=0
    this.fear=vec()
    // `over`: the drive home has failed, the vehicle can be left standing.
    this.over=this.done=false
    this.fits=b=>needsHelp(b)&&(isGrave(b)?!this.full:this.seated<SEATS)&&
      sq(b.p.x-u.p.x,b.p.z-u.p.z)<REACH*REACH&&this.sees(b.p)
  }
  get seated(){return this.aboard.length-(this.full&&this.rider?1:0)}
  get crowd(){return this.arena.crowd}
  // Nobody sits in it: both are in the street, or do not come back.
  get empty(){
    const {phase,u}=this
    return (phase===this.working||phase===this.boarding)&&!!u.crew?.every(a=>a.dead||a.cells.length>0)
  }

  step(dt,t){
    const {u}=this
    if(!(u.hp>0)||!this.medics.response.units.includes(u))return this.lost()
    this.phase(dt,t)
    this.swing(dt)
    if(this.bags.length)this.carryBags(dt)
  }
  enter(job,t){
    this.job=job
    this.began=t
    this.result=0
  }

  // ---- What the vehicle is about

  coming(dt,t){
    const {u,crowd}=this
    if(!u.stopped||!crowd.deployed.has(u))return
    u.crew=crowd.people.filter(a=>a.unit===u&&!a.dead)
    this.lead=u.crew[0]
    this.mate=u.crew[1]??null
    // From now on it stays where it is, even if the street ahead clears.
    if(u.route)u.route.staged=0
    for(const a of u.crew){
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
    if(u.hp<this.hp-BUMP||u.crew.length<2)return true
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
      if(near(a,g)||t>this.began+16)this.leaveStreet(a)
    }
    if(left||this.angle>.02)return
    if(!u.crew.some(a=>!a.dead)){this.over=true;return}
    this.packUp()
    this.phase=this.leaving
    this.began=t
    if(!goOut(this.arena,u))this.over=true
  }
  leaving(dt,t){
    const {u}=this
    if(u.leaving||this.over)return
    if(u.speed>.3)this.began=t
    this.over=t>this.began+12||u.stopped&&!goOn(this.arena,u)
  }
  // Shot to pieces, left behind, or taken by somebody else.
  lost(){
    const {u,arena}=this
    this.fear.copy(u.p)
    this.sendAway()
    if(!(u.hp>0))for(const b of this.aboard)if(!b.dead){
      b.dead=true
      arena.score?.casualty?.(b)
    }
    if(this.lead?.partner)release(this.lead)
    this.packUp()
    this.done=true
  }

  // ---- What the two do

  // The nearest one first. With somebody aboard they do not wait for anything
  // else. Otherwise they see to the dead, and collect who was covered before.
  seek(dt,t){
    if(t<this.next)return
    this.next=t+THINK
    const {medics,lead,u,crowd}=this
    if(t<this.until){
      const b=nearestPatient(crowd,lead.p,REACH,this.fits)
      if(b){
        interrupt(lead)
        lookAfter(lead,b)
        b.transient=undefined
        return this.workOn(b,this.tend,t)
      }
      if(!this.full&&!this.aboard.length){
        const stray=medics.takeStray(u.p,REACH)
        if(stray){
          this.litter=stray.litter
          this.rider=stray.rider
          return this.enter(this.gather,t)
        }
        if(this.nextBody(0)){this.nextBody(1);return this.enter(this.veil,t)}
        const sheet=medics.nearestSheet(u.p,REACH)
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
    const {lead,patient:b}=this
    if(this.result===LOST||b.dead){
      this.patient=null
      if(lead.partner)release(lead)
      return this.enter(this.seek,t)
    }
    aside.set(b.p.x-lead.p.x,0,b.p.z-lead.p.z)
    if(aside.lengthSq()<.01)aside.set(1,0,0)
    this.go(this.mateGoal,aside.setLength(.85).add(b.p),3.7,.3,TREATING,b.p)
    if(this.result!==TREATED)return
    if(isGrave(b)){
      stayDown(b)
      return this.enter(this.fetch,t)
    }
    relieve(b)
    release(lead)
    this.patient=null
    // They come along, so for a while they walk like one of the crew.
    Object.assign(b,{role:'ambulance',unit:this.u,panic:0,exit:null,spot:null,crossing:false,signalWait:false})
    b.escort=lead
    lead.escort=b
    this.guest=b
    this.enter(this.walk,t)
  }
  walk(dt,t){
    const {guest:b,lead,mate,u}=this
    if(!b||b.dead||b.unit!==u){
      this.guest=lead.escort=null
      return this.enter(this.seek,t)
    }
    this.go(this.mateGoal,this.at(1.5,BEHIND),3.7,.35)
    if(near(mate,this.mateGoal)||t>this.began+9)this.open=true
    this.go(this.guestGoal,this.at(0,STEP),1.45,.35)
    // The helper is on the right, where the arms of the two poses meet.
    this.go(this.leadGoal,spot.set(b.p.x-b.face.z*.5,0,b.p.z+b.face.x*.5),2.6,.05)
    const late=t>this.began+45
    if(!late&&(!near(b,this.guestGoal)||this.angle<WIDE-.2))return
    b.escort=lead.escort=this.guest=null
    this.leaveStreet(b)
    this.aboard.push(b)
    this.arena.score?.rescue?.(b)
    this.enter(this.seek,t)
  }

  // Open the doors and roll the stretcher out, feet first.
  fetch(dt,t){
    const {mate,patient:b}=this
    if(this.given(b))return this.giveUp(t)
    this.attend(b)
    if(!this.litter){
      this.go(this.mateGoal,this.at(0,BEHIND),3.9,.35)
      if(!near(mate,this.mateGoal)&&t<this.began+20)return
      this.open=true
      if(this.angle<WIDE-.1)return
      this.litter=new Litter()
      this.slide=1
      this.medics.gear.push(this.litter.deck,this.litter.legs)
      this.clatter()
    }
    this.slide=Math.max(0,this.slide-dt/1.4)
    this.place(this.slide)
    this.go(this.mateGoal,this.at(0,Math.max(BEHIND,OUT+(BAY-OUT)*smooth(this.slide)+LENGTH+GRIP)),2,.1,0,null,true)
    if(this.slide)return
    this.aim(b)
    this.enter(this.bring,t)
  }
  // Where the stretcher will stand: beside them, its head to the ambulance.
  aim(b){
    const {lead,litter}=this
    ahead.set(b.p.x-litter.p.x,0,b.p.z-litter.p.z).normalize()
    const side=(lead.p.x-b.p.x)*-ahead.z+(lead.p.z-b.p.z)*ahead.x>0?-1:1
    this.park.set(b.p.x-ahead.z*side*.95,0,b.p.z+ahead.x*side*.95).addScaledVector(ahead,LENGTH+GRIP)
  }
  bring(dt,t){
    const {mate,patient:b}=this
    if(this.given(b))return this.giveUp(t)
    this.attend(b)
    this.go(this.mateGoal,this.park,3.1,.3,0,null,t>this.began+22)
    this.tow(mate,-1,dt)
    if(near(mate,this.mateGoal)||t>this.began+35)this.enter(this.lift,t)
  }
  // Down with it, over they go, and up again.
  lift(dt,t){
    const {litter,patient:b,mate}=this
    if(!litter.load){
      if(this.given(b))return this.giveUp(t)
      this.attend(b)
      const x=b.p.x-litter.p.x,z=b.p.z-litter.p.z,l=Math.hypot(x,z)||1
      this.go(this.mateGoal,spot.set(litter.p.x-x/l*.75,0,litter.p.z-z/l*.75),2.4,.3,TREATING,litter.p)
      const low=litter.level(LOWERED,dt)
      litter.settle(this.floor)
      if(!low||!near(mate,this.mateGoal)&&t<this.began+4)return
      if(l>.06){
        const k=Math.min(1,dt*1.9/l)
        b.p.x-=x*k
        b.p.z-=z*k
        return
      }
      this.takeUp(b)
    }
    const up=litter.level(RAISED,dt)
    litter.settle(this.floor)
    if(up)this.enter(this.gather,t)
  }
  takeUp(b){
    const {litter,lead}=this
    this.patient=null
    this.rider=b
    if(b.shroud)this.medics.removeSheet(b)
    else{
      if(lead.partner)release(lead)
      this.leaveStreet(b)
    }
    litter.carry(b)
    this.clatter()
  }
  // One to the head and one to the feet.
  gather(dt,t){
    const {litter,lead,mate}=this
    this.go(this.leadGoal,litter.at(0,LENGTH+GRIP,spot),3,.3)
    this.go(this.mateGoal,litter.at(0,-LENGTH-GRIP,spot),3,.3)
    const late=t>this.began+12
    if(!near(mate,this.mateGoal)&&!late)return
    // They were on their way to somebody with it.
    if(!litter.load&&this.patient&&!this.given(this.patient)){
      this.aim(this.patient)
      return this.enter(this.bring,t)
    }
    if(near(lead,this.leadGoal)||late)this.enter(this.roll,t)
  }
  roll(dt,t){
    const {litter,lead}=this
    this.open=true
    this.go(this.leadGoal,this.at(0,HALF+.65),litter.load?2.2:2.8,.3,0,null,t>this.began+30)
    this.tow(lead,1,dt)
    this.go(this.mateGoal,litter.at(0,-LENGTH-GRIP,spot),3,.06,0,null,true)
    if(!near(lead,this.leadGoal)&&t<this.began+45||this.angle<WIDE-.1)return
    this.slide=0
    this.enter(this.load,t)
  }
  // In through the doors, head first. Nothing interrupts these two seconds.
  load(dt,t){
    const {litter}=this
    this.go(this.leadGoal,this.at(1.65,HALF+.8),2.4,.3)
    if(this.slide===0&&t<this.began+.9){
      const k=Math.min(1,dt/Math.max(dt,this.began+.9-t))
      litter.p.lerp(this.at(0,OUT),k)
      litter.dir.lerp(ahead.set(0,0,-1).applyQuaternion(this.u.q),k).setY(0).normalize()
      this.settle(dt)
    }else{
      this.slide=Math.min(1,this.slide+dt/1.7)
      this.place(this.slide)
    }
    const rear=this.slide?OUT+(BAY-OUT)*smooth(this.slide):OUT
    this.go(this.mateGoal,this.at(0,Math.max(BEHIND,rear+LENGTH+GRIP)),2.6,.1,0,null,true)
    if(this.slide<1)return
    this.clatter()
    const b=this.rider
    if(b){
      this.full=this.stowed=true
      if(!b.shroud){
        this.aboard.push(b)
        this.arena.score?.rescue?.(b)
      }
    }else{
      this.medics.drop(litter.deck,litter.legs)
      this.litter=null
    }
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
    const {fear,u,crowd,patient}=this
    if(!this.hiding){
      this.hiding=true
      this.scared=t
      if(this.job===this.tend&&this.lead.partner){
        release(this.lead)
        this.patient=null
      }
      this.sendAway()
    }
    if(t>this.scared+NOISE)return this.flee(t)
    if(patient&&!patient.shroud&&this.patient)stayDown(patient)
    const local=spot.subVectors(fear,u.p).applyQuaternion(inverse.copy(u.q).invert())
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
    if(this.lead?.partner)release(this.lead)
    this.patient=null
    this.sendAway()
    if(this.litter&&!this.stowed)this.strand()
    this.medics.shun(this.u.p,t)
    this.goHome(t)
  }
  // Whoever was on the way to the ambulance looks after themselves again.
  sendAway(){
    const {guest:b,crowd}=this
    if(!b)return
    b.escort=this.lead.escort=this.guest=null
    if(!b.dead&&b.cells.length)crowd.retreat(b,this.fear)
  }
  strand(){
    // Half way through the doors, it comes down behind them.
    if(this.job===this.fetch||this.job===this.load&&this.slide)this.place(this.slide=0)
    if(this.litter)this.medics.strays.push({litter:this.litter,rider:this.rider})
    this.litter=this.rider=null
  }

  // ---- The parts that these jobs are made of

  // Rescued by somebody else, dead, or gone.
  given(b){return b.shroud?!this.medics.sheets.includes(b):b.dead||!b.cells.length}
  giveUp(t){
    if(this.lead.partner)release(this.lead)
    this.patient=null
    this.enter(this.litter&&!this.stowed?this.gather:this.seek,t)
  }
  // The first one stays with a patient, and walks ahead to one of the dead.
  attend(b){
    const {lead,leadGoal}=this
    if(!b.shroud){
      stayDown(b)
      this.go(leadGoal,lead.p,0,9,TREATING,b.p)
      return
    }
    aside.set(lead.p.x-b.p.x,0,lead.p.z-b.p.z)
    if(aside.lengthSq()<.01)aside.set(1,0,0)
    this.go(leadGoal,aside.setLength(.9).add(b.p),2.8,.3,this.job===this.lift?TREATING:0,b.p)
  }
  at(x,z,out=spot){return out.set(x,0,z).applyQuaternion(this.u.q).add(this.u.p)}
  go(g,p,pace,close,act=0,look=null,touch=false){
    g.p.set(p.x,0,p.z)
    g.pace=pace
    g.near=close
    g.act=act
    g.touch=touch
    if(look)g.look.set(look.x,.3,look.z)
  }
  stand(a,g){this.go(g,a.p,0,9)}
  // A wall in between means a long way round the corner.
  sees(p){
    from.copy(this.lead.p).y+=1.1
    ahead.set(p.x-from.x,p.y+.5-from.y,p.z-from.z)
    const d=ahead.length()
    if(d<1.5)return true
    const hit=this.arena.physics?.ray?.(from,ahead.multiplyScalar(1/d),d-.7,this.u,true)
    return !hit||!WALL[hit.obj?.kind]
  }
  // Called for each of them from the crowd, on every step.
  steer(a,dt,wish){
    const {crowd}=this
    if(a===this.lead&&a.partner&&this.job===this.tend&&!this.hiding){
      this.result||=treat(crowd,a,dt,wish,CARE,RUN)
      if(wish.lengthSq())crowd.avoid(a,wish,false)
    }else{
      const g=a===this.lead?this.leadGoal:a===this.mate?this.mateGoal:this.guestGoal
      const d=Math.sqrt(sq(g.p.x-a.p.x,g.p.z-a.p.z))
      if(d<=g.near){
        wish.set(0,0,0)
        if(g.act&&a.act!==g.act)begin(a,g.act,1,g.look)
        return
      }
      if(a.act)interrupt(a)
      this.around(a.p,g.p,wish).setLength(Math.min(g.pace,.4+2.6*d))
      // Beside their own vehicle that way is all they need. The distance that
      // everybody keeps from cars would hold them off its doors.
      if(!g.touch&&(Math.abs(from.x)>3||Math.abs(from.z)>HALF+1.6))crowd.avoid(a,wish,false)
      if(a.escort)undoPush(wish,a.p,a.escort.p)
    }
    wish.clampLength(0,4)
  }
  // The straight way, or first to a corner of the ambulance if that is where
  // the straight way leads through.
  around(p,to,wish){
    const {u}=this
    inverse.copy(u.q).invert()
    from.set(p.x-u.p.x,0,p.z-u.p.z).applyQuaternion(inverse)
    ahead.set(to.x-u.p.x,0,to.z-u.p.z).applyQuaternion(inverse)
    if(crosses(from,ahead)){
      const side=Math.abs(from.x-1.95)+Math.abs(ahead.x-1.95)<Math.abs(from.x+1.95)+Math.abs(ahead.x+1.95)?1.95:-1.95
      const end=Math.abs(from.x)<1.6?from.z:ahead.z
      ahead.set(side,0,Math.sign(end||1)*(HALF+.7))
    }
    return wish.subVectors(ahead,from).applyQuaternion(u.q).setY(0)
  }
  // Out of the crowd: into the vehicle, or onto the stretcher.
  leaveStreet(a){
    const i=this.crowd.people.indexOf(a)
    if(i>=0)this.crowd.remove(i)
    const bag=this.bags.findIndex(b=>b.a===a)
    if(bag>=0)this.medics.drop(this.bags.splice(bag,1)[0].bag)
  }
  clatter(){this.arena.emit?.('stretcher',this.litter.p.clone(),1)}
  // The stretcher behind whoever holds this end of it.
  tow(a,end,dt){
    const {litter}=this,x=litter.p.x+litter.dir.x*LENGTH*end-a.p.x,z=litter.p.z+litter.dir.z*LENGTH*end-a.p.z
    const l=Math.hypot(x,z)
    if(l>GRIP)litter.pull(a.p.x+x/l*GRIP,a.p.z+z/l*GRIP,end)
    this.settle(dt)
  }
  settle(dt){
    const {litter}=this,ground=pavement(litter.p.x,litter.p.z,this.arena.craters)
    // Small wheels take a kerb with a bump, not with a jump.
    this.floor=this.floor===undefined?ground:this.floor+clamp(ground-this.floor,-1.2*dt,1.2*dt)
    litter.settle(this.floor)
  }
  // From the street (0) to the floor of the vehicle (1).
  place(k){
    const {litter,u}=this,s=smooth(k),lift=clamp((s-.12)/.3,0,1)
    this.at(0,OUT+(BAY-OUT)*s,litter.p)
    litter.dir.set(0,0,-1).applyQuaternion(u.q)
    this.floor=pavement(litter.p.x,litter.p.z,this.arena.craters)
    litter.height=RAISED
    litter.settle(this.floor)
    litter.deck.p.y+=(u.p.y-u.s.y*.5+FLOOR+.16-litter.deck.p.y)*lift
    litter.legs.shown=lift<.7
  }
  swing(dt){
    const want=this.open?WIDE:0
    if(this.angle===want||!this.u.rear)return
    this.angle+=clamp(want-this.angle,-SWING*dt,SWING*dt)
    for(const door of this.u.rear)door.rotation.setFromAxisAngle(UP,door.side*this.angle)
  }
  // On the back while they walk, beside them on the ground while they kneel.
  carryBags(dt){
    for(const item of this.bags){
      const {a,bag}=item,{face:f,p}=a,size=a.style.size
      item.put=clamp(item.put+(a.act===TREATING&&a.speed<.5?4:-4)*dt,0,1)
      const s=smooth(item.put)
      // Its base lies against the back, and stands on the ground later on.
      bag.p.set(p.x-f.x*.13*size,p.y+1.2*size,p.z-f.z*.13*size)
      if(s)bag.p.lerp(spot.set(p.x-f.z*.52+f.x*.2,p.y,p.z+f.x*.52+f.z*.2),s)
      bag.q.setFromAxisAngle(UP,Math.atan2(f.x,f.z)).multiply(inverse.setFromAxisAngle(RIGHT,(s-1)*Math.PI/2))
    }
  }
  packUp(){
    if(this.litter){
      if(this.stowed)this.medics.drop(this.litter.deck,this.litter.legs)
      else this.strand()
    }
    for(const {bag} of this.bags)this.medics.drop(bag)
    this.bags.length=0
    this.litter=null
  }
}

// Does the straight line between two places run through the vehicle?
function crosses(a,b){
  const w=1.45,l=HALF+.35
  let t0=0,t1=1
  const dx=b.x-a.x,dz=b.z-a.z
  for(const [p,d,m] of [[a.x,dx,w],[a.z,dz,l]]){
    if(Math.abs(d)<1e-6){if(Math.abs(p)>=m)return false;continue}
    const u=(-m-p)/d,v=(m-p)/d
    t0=Math.max(t0,Math.min(u,v))
    t1=Math.min(t1,Math.max(u,v))
  }
  return t0<t1
}
// Two who walk arm in arm do not step aside for one another. Take back what
// avoid() in crowd-avoid.js has just added for that.
const ELBOW=.79
function undoPush(wish,p,q){
  const dx=p.x-q.x,dz=p.z-q.z,d=Math.sqrt(sq(dx,dz))
  if(d>ELBOW||d<.001)return
  const weight=(ELBOW-d)*7/d
  wish.x-=dx*weight
  wish.z-=dz*weight
}
