import {vec,clamp} from './common.js'
import {MOOD} from './crowd-mood.js'
import {pavement} from './crowd-routing.js'
import {FLOOR,BAY} from './ambulance.js'
import {Litter,RAISED,LOWERED,LENGTH} from './medic-gear.js'
import {Team,HALF,BEHIND,WIDE,near,smooth,lag,sq} from './medic-steps.js'
import {release} from './crew-duty.js'
import {takeBody,ride} from './medic-rider.js'

// What two paramedics do with a stretcher, from the open doors to the patient
// and back. Each job is a method, and `this.job` is the one at hand.
const {TREATING}=MOOD
const OUT=HALF+LENGTH+.5 // its middle, once it stands behind the vehicle
const GRIP=.43 // from the end of the stretcher to whoever holds it there
// Seconds after which they make do with where they have got to, and the
// metres from the doors within which that will do.
const LATE=40,CLOSE=5
// Metres that a stretcher needs to each side, and how fast it gives way.
const SLIM=.42,SWERVE=2.4
// Seconds until it has rolled in through the doors, or out, and until it
// stands in line with them.
const ROLL=2.4,SWING=1.3
const PLACES=[[1,1],[-1,1],[1,0],[-1,0]]
// Whoever gets no further with it puts it down if they are as close as this.
const ENOUGH=2.4
const spot=vec(),ahead=vec()

export class StretcherTeam extends Team{
  constructor(medics,u){
    super(medics,u)
    this.litter=null
    // Who lies on it: a person or one of the dead under a sheet.
    this.rider=null
    this.stowed=this.full=false
    this.slide=0
    this.park=vec()
  }

  // Open the doors and roll it out, feet first.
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
    this.slide=Math.max(0,this.slide-dt/ROLL)
    this.place(this.slide)
    this.go(this.mateGoal,this.foot(1),3.2,.1,0,null,true)
    mate.tow=-1
    if(this.slide)return
    this.aim(b)
    this.enter(this.bring,t)
  }
  // Where the stretcher will stand: beside them, its head to the ambulance.
  // Along a wall only one side is left, or the space before them.
  aim(b){
    const {lead,litter}=this
    ahead.set(b.p.x-litter.p.x,0,b.p.z-litter.p.z).normalize()
    const side=(lead.p.x-b.p.x)*-ahead.z+(lead.p.z-b.p.z)*ahead.x>0?-1:1
    for(const [turn,past] of PLACES){
      this.park.set(b.p.x-ahead.z*side*turn*.95,0,b.p.z+ahead.x*side*turn*.95).addScaledVector(ahead,(LENGTH+GRIP)*past)
      if(this.free(this.park))return
    }
  }
  bring(dt,t){
    const {mate,patient:b}=this
    if(this.given(b))return this.giveUp(t)
    this.attend(b)
    this.go(this.mateGoal,this.park,3.1,.3)
    mate.tow=-1
    this.tow(mate,-1,dt)
    const stuck=mate.squeeze>this.crowd.time&&sq(b.p.x-this.litter.p.x,b.p.z-this.litter.p.z)<ENOUGH*ENOUGH
    if(near(mate,this.mateGoal)||stuck||t>this.began+LATE)this.enter(this.lift,t)
  }
  // Down with it, over they go, and up again.
  lift(dt,t){
    const {litter,patient:b,mate}=this
    if(!this.rider){
      if(this.given(b))return this.giveUp(t)
      this.attend(b)
      const x=b.p.x-litter.p.x,z=b.p.z-litter.p.z,l=Math.hypot(x,z)||1
      this.go(this.mateGoal,spot.set(litter.p.x-x/l*.75,0,litter.p.z-z/l*.75),2.4,.3,TREATING,litter.p)
      const low=litter.level(LOWERED,dt)
      litter.settle(this.floor)
      if(!low||!near(mate,this.mateGoal)&&t<this.began+4)return
      if(b.shroud&&l>.06){
        const k=Math.min(1,dt*1.9/l)
        b.p.x-=x*k
        b.p.z-=z*k
        return
      }
      this.takeUp(b)
    }
    if(litter.lifted<1){
      litter.lifted=Math.min(1,litter.lifted+dt/1.1)
      if(litter.lifted<1)return
    }
    if(!litter.load)litter.carry(this.rider)
    const up=litter.level(RAISED,dt)
    litter.settle(this.floor)
    if(up)this.enter(this.gather,t)
  }
  takeUp(b){
    const {litter,lead}=this
    this.patient=null
    this.rider=litter.rider=b
    if(b.shroud){
      this.medics.removeSheet(b)
      litter.rider=null
    }else{
      if(lead.partner)release(lead)
      takeBody(this.crowd,b,litter)
    }
    this.clatter()
  }
  // Whoever dies on the stretcher does not stay there. Those who are inside the
  // ambulance already do, and are no longer in the street for anybody else.
  lostRider(){
    const {litter,rider}=this
    if(!litter||!rider||rider.shroud||!rider.dead&&rider.cells.length)return false
    this.rider=null
    if(this.stowed&&this.u.hp>0){
      litter.rider=rider.carried=null
      this.leaveStreet(rider)
    }else litter.clear()
    return true
  }
  // One to the head and one to the feet.
  gather(dt,t){
    const {litter,lead,mate}=this
    // It may still be down if they lost somebody while they lifted them.
    if(!litter.level(RAISED,dt))litter.settle(this.floor)
    this.go(this.leadGoal,litter.at(0,LENGTH+GRIP,spot),3,.3)
    this.go(this.mateGoal,litter.at(0,-LENGTH-GRIP,spot),3,.3)
    const late=t>this.began+12
    if(!near(mate,this.mateGoal)&&!late)return
    // They were on their way to somebody with it.
    if(!this.rider&&this.patient&&!this.given(this.patient)){
      this.aim(this.patient)
      return this.enter(this.bring,t)
    }
    if(near(lead,this.leadGoal)||late)this.enter(this.roll,t)
  }
  roll(dt,t){
    const {litter,lead,mate}=this,late=t>this.began+LATE
    this.open=true
    this.go(this.leadGoal,this.at(0,HALF+.65),this.rider?2.2:2.8,.3)
    this.tow(lead,1,dt)
    this.go(this.mateGoal,litter.at(0,lag(lead.speed)-LENGTH-GRIP,spot),3.4,.06,0,null,true)
    lead.tow=-1
    mate.tow=this.holds(mate)?1:0
    if(!near(lead,this.leadGoal)&&!late||this.angle<WIDE-.1)return
    // No way through. The next crew may have more luck.
    if(late&&lead.p.distanceTo(this.at(0,HALF))>CLOSE){
      this.strand()
      return this.goHome(t)
    }
    this.slide=0
    this.round=0
    this.enter(this.load,t)
  }
  // Where whoever pulls it out (1) or pushes it in (-1) walks to meanwhile.
  foot(way){
    const k=this.slide,speed=6*k*(1-k)*(OUT-BAY)/ROLL
    return this.at(0,Math.max(BEHIND,OUT+(BAY-OUT)*smooth(k)+LENGTH+GRIP+way*lag(speed)))
  }
  // In through the doors, head first, as soon as somebody is there to push.
  // Nothing interrupts these few seconds.
  load(dt,t){
    const {litter,mate}=this,{dir}=litter,pushes=this.holds(mate)&&mate.face.x*dir.x+mate.face.z*dir.z>.7
    // Beside it, clear of the open door.
    this.go(this.leadGoal,this.at(1.25,HALF+1.5),2.4,.3)
    mate.tow=pushes?1:0
    // It swings round to the doors. Whoever is not at its foot end by then
    // walks to a place behind it (1) and comes up from there, facing it (2).
    const swung=this.began+SWING
    if(!this.round&&t>=swung)this.round=pushes?2:1
    if(this.round===1&&near(mate,this.go(this.mateGoal,this.at(0,OUT+LENGTH+GRIP+.6),3.2,.2,0,null,true),.05))this.round=2
    if(this.round!==1)this.go(this.mateGoal,this.foot(-1),3.2,.1,0,null,true)
    if(this.slide===0&&(t<swung||!pushes&&t<swung+5)){
      const k=Math.min(1,dt/Math.max(dt,swung-t))
      litter.p.lerp(this.at(0,OUT),k)
      dir.lerp(ahead.set(0,0,-1).applyQuaternion(this.u.q),k).setY(0).normalize()
      this.settle(dt)
    }else{
      this.slide=Math.min(1,this.slide+dt/ROLL)
      this.place(this.slide)
    }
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

  // Close enough to the foot end to have their hands on it.
  holds(a){
    const {x,z}=this.litter.at(0,-LENGTH-GRIP,spot)
    return sq(a.p.x-x,a.p.z-z)<.35**2
  }
  clatter(){this.arena.emit?.('stretcher',this.litter.p.clone(),1)}
  // The stretcher behind whoever holds this end of it.
  tow(a,end,dt){
    const {litter}=this,x=litter.p.x+litter.dir.x*LENGTH*end-a.p.x,z=litter.p.z+litter.dir.z*LENGTH*end-a.p.z
    const l=Math.hypot(x,z)
    if(l>GRIP)litter.pull(a.p.x+x/l*GRIP,a.p.z+z/l*GRIP,end)
    this.swerve(0,dt)
    this.swerve(-LENGTH*end,dt)
    this.settle(dt)
  }
  // Whoever walks at the other end keeps it out of the cars there.
  swerve(along,dt){
    const {p}=this.litter,{x,z}=this.litter.at(0,along,spot)
    this.clearCars(spot,SLIM,SWERVE*dt)
    p.x+=spot.x-x
    p.z+=spot.z-z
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
  // They leave it where it is, with whoever lies on it.
  strand(){
    const {litter}=this
    // Half way through the doors, it comes down behind them.
    if(litter&&(this.job===this.fetch||this.job===this.load&&this.slide)){
      this.place(this.slide=0)
      if(litter.rider)ride(litter)
    }
    if(litter)this.medics.strays.push({litter,rider:this.rider,since:this.arena.time})
    this.litter=this.rider=null
  }
}
