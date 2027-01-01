import {TAU,clamp,vec} from '../common.js'
import {displayed} from '../motion.js'
import {memory} from '../crowd-bones.js'
import {localStyles} from '../crowd-folk.js'
import {firefight} from '../crowd-crews.js'
import {kerbOf} from '../reactor-escape.js'
import {TUB,WHEEL} from './pier-shapes.js'

// Who sits in the big wheel and on the drop ride. Like the riders of the cable cars they
// are drawn by the crowd and are no part of its simulation. When the current fails they
// hang where they are, wave and call, until the crew of a fire engine brings them down.
const SEEN=70,REACH=SEEN+26,HEARD=95    // metres
const CLOSE=16,MIDDLE=100               // squares of metres
const SHARE=.6                          // of the seats that are taken
const RAISE=.5                          // seconds until an arm is up
const PAUSES=[5,8,6,11]                 // seconds between two calls
// Where the feet of a rider are: behind the strut of a gondola, and below a seat of the drop ride.
const FLOOR=TUB.floor+.34,ASIDE=.42,BEHIND=.22,SEAT=2.72,HANG=-.12

const clothes=arena=>{
  const {occupants}=arena.crowd??{}
  return occupants?.wardrobe?localStyles(occupants.wardrobe,'pier')??occupants.styles:null
}
const sitting=(style,seed)=>({p:vec(),face:vec(0,0,1),role:'civilian',airborne:false,recover:0,speed:0,panic:0,phase:seed,seated:1,tow:0,
  style:style.bag?{...style,bag:0,outfit:undefined}:style,lap:1,phone:false,wave:0,gaze:0,nod:0,coverage:1,figure:memory()})
// Each place of a ride: what carries it, where it is on that, and which way it looks.
function places(ride){
  if(ride.tubs)return ride.tubs.flatMap((on,i)=>{
    const side=i%2?1:-1
    return [-1,1].map(s=>({on,at:vec(-side*BEHIND,FLOOR,s*ASIDE),yaw:side*Math.PI/2}))
  })
  return Array.from({length:12},(_,i)=>({on:ride,at:vec(Math.sin(i/12*TAU)*SEAT,HANG,Math.cos(i/12*TAU)*SEAT),yaw:i/12*TAU}))
}

export class Riders{
  constructor(arena,{wheel,spinners}){
    this.arena=arena
    this.rides=[wheel,spinners.find(o=>o.kind==='drop')].filter(Boolean).map(ride=>({ride,seats:null}))
    this.shown=[]
    this.quiet=this.calls=0
  }
  fill(ride){
    const styles=clothes(this.arena)
    if(!styles?.length)return null
    return places(ride).map((o,seed)=>({...o,seed})).filter(o=>o.seed*.618%1<SHARE)
      .map(o=>({...o,lod:0,pose:sitting(styles[(o.seed*11+4)%styles.length],o.seed)}))
  }
  // What the crowd draws on top of its own people: [{pose,lod}].
  people(view,forward,dt){
    const {shown,arena:{time}}=this
    shown.length=0
    for(const entry of this.rides){
      const {ride}=entry
      if(ride.gone||ride.loose||ride.p.distanceToSquared(view.eye)>REACH*REACH)continue
      entry.seats??=this.fill(ride)
      if(!entry.seats)break
      // The wheel turns on for the eye between two of its poses for the solver.
      ride.pose()
      const {stuck}=ride
      for(const o of entry.seats)if(o.on.on!==false&&!o.on.empty)this.show(o,stuck,view,forward,time,dt)
    }
    return shown
  }
  show(o,stuck,view,forward,time,dt){
    const {pose,seed}=o,{p,q}=displayed(o.on,view),{eye}=view
    pose.p.copy(o.at).applyQuaternion(q).add(p)
    // Arms get tired, so they take turns.
    pose.wave=clamp(pose.wave+(stuck&&Math.sin(time*.45+seed*2.1)>-.3?dt:-dt)/RAISE,0,1)
    const x=pose.p.x-eye.x,y=pose.p.y-eye.y,z=pose.p.z-eye.z,d=x*x+y*y+z*z
    if(d>SEEN*SEEN||x*forward.x+y*forward.y+z*forward.z<.3*Math.sqrt(d)-2)return
    pose.face.set(Math.sin(o.yaw),0,Math.cos(o.yaw))
    pose.gaze=.6*Math.sin(time*.31+seed)**3
    pose.nod=stuck?.3:.06
    o.lod=d<CLOSE?0:d<MIDDLE?1:2
    this.shown.push(o)
  }
  // Now and then one of those who hang up there calls down to the street.
  call(seconds){
    const {viewer}=this.arena
    if((this.quiet-=seconds)>0||!viewer)return
    const ride=this.rides.find(({ride:o})=>o.stuck&&o.p.distanceToSquared(viewer)<HEARD*HEARD)?.ride
    if(!ride)return
    const n=this.calls++,from=ride.tubs?.filter(o=>o.on&&!o.empty)??[ride]
    this.quiet=PAUSES[n%PAUSES.length]
    this.arena.emit('panic',from[n*7%from.length].p.clone(),1)
  }
}

// At the platform people get on with the current, and off while a crew is at work. From the
// train they climb down beside its chain.
const PLATFORM=1.2                      // metres above the lowest place of a gondola
function board(ride){
  if(ride.gone||ride.loose||!ride.lit&&!ride.crank)return
  if(ride.tubs){
    ride.pose()
    for(const o of ride.tubs)if(o.p.y<ride.p.y-WHEEL.radius+PLATFORM)o.empty=!ride.lit
  // While nobody is near, the drop ride does not move.
  }else if(!ride.near||ride.p.y<ride.height+PLATFORM)ride.empty=!ride.lit
}

// What a crew is there for, see `care` in response.js. Until that is over nobody sends their
// engine home. Whoever gets to it may still take it, see pilot-car.js.
const RAMP=20.5                         // metres from the axle of the wheel to the foot of its ramp
class Job{
  constructor(arena,wheel){
    this.arena=arena
    this.foot=wheel?vec(wheel.home.x,0,wheel.home.z-RAMP):null
    this.over=false
    this.done=true
  }
  // They walk to the wheel. Fires in reach and the injured come first, as for every crew.
  steer(a,dt,wish){
    const {crowd}=this.arena,{foot}=this
    if(foot)wish.set(foot.x+a.offset*1.3-a.p.x,0,foot.z-a.p.z)
    else wish.subVectors(a.station,a.p).setY(0)
    wish.setLength(wish.lengthSq()<1.6?0:3.34)
    firefight(crowd,a,dt,wish)
    crowd.avoid(a,wish,false)
    wish.clampLength(0,4)
  }
}

// There are two fire engines for the whole city. While people hang in the rides one of them
// is at the pier, so it is missing elsewhere. Its crew turns the wheel by hand, and after one
// turn, which takes three minutes, everybody is down. Nobody is called again until the rides
// have had current and people get on.
const BRIGADE=2
const PATIENCE=6                        // seconds until somebody calls, the lights may only flicker
const ASKS=12,LATER=20                  // seconds of calling, and until the next attempt if none got through
const CLOSE_BY=45                       // metres from its place at which an engine gets the job
const UNPACKS=10                        // seconds from then on until they are at work
export class Rescue{
  constructor(arena,{wheel,train,spinners}){
    this.arena=arena
    // From the others one can climb down alone.
    this.rides=[wheel,train,...spinners.filter(o=>o.kind==='drop')].filter(Boolean)
    this.reset()
  }
  reset(){
    this.hung=this.asked=this.next=this.there=0
    this.p=this.call=this.job=null
    this.told=false
  }
  // Called twice a second.
  look(seconds){
    const {rides,arena:{response,time}}=this
    for(const o of rides)board(o)
    if(!response)return
    const hangs=rides.some(o=>o.stuck)
    // The reactor needs both engines.
    if(!hangs||response.urgent!==this.call&&response.urgent?.until>time){
      this.release(response)
      if(!hangs)this.reset()
      return
    }
    if((this.hung+=seconds)<PATIENCE)return
    // One place does for all rides: beside the wheel, as long as that stands.
    const {home,middle,p}=rides.find(o=>!o.gone&&!o.loose)
    this.p??=kerbOf(home??middle??p)
    const engine=response.units.find(u=>u.kind==='engine'&&u.hp>0&&!u.leaving&&!u.care?.over&&u.site.equals(this.p))
    if(engine)this.keep(response,engine,seconds)
    else this.ask(response,seconds)
    for(const o of rides)o.crank=this.there>UNPACKS
  }
  // The engine may go home.
  release(response){
    if(response.urgent===this.call)response.urgent=null
    if(this.job)this.job.over=true
    this.job=null
    this.there=0
    for(const o of this.rides)o.crank=false
  }
  // Without a job it would turn round where it arrives, since its report is old by then. On
  // the way it has none, so it gives up like any other if the streets are blocked.
  keep(response,engine,seconds){
    const {arena,p}=this,[wheel]=this.rides
    if(response.urgent===this.call)response.urgent=null
    this.asked=this.next=0
    if(engine.p.distanceToSquared(p)<CLOSE_BY*CLOSE_BY){
      this.job??=new Job(arena,wheel.tubs&&!wheel.loose?wheel:null)
      engine.care??=this.job
      this.there+=seconds
    }
    if(this.told)return
    this.told=true
    arena.emit('notice',p.clone(),1,null,{text:'The pier is dark',sub:'A fire engine is tied up there',tone:'info'})
  }
  // Whoever has no way to the pier looks for one in every call, so they do not go on for ever.
  // While both engines are out one of them has to come home first.
  ask(response,seconds){
    const {time}=this.arena
    this.there=0
    if(time<this.next||response.units.filter(u=>u.kind==='engine'&&u.hp>0).length>=BRIGADE)return
    if((this.asked+=seconds)>ASKS){
      this.asked=0
      this.next=time+LATER
      return
    }
    this.call={life:1,p:this.p,until:time+1}
    response.urgent=this.call
    response.alarm=Math.max(response.alarm,time+1)
  }
}
