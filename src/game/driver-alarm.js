import {MAT as M,PITCH,clamp,seeded} from './common.js'
import {isTruck} from './automotive-parts.js'
import {laneIndex} from './road-course.js'
import {advanceDrill,backOff,canRetreat,canTurnBack,goHome,homeTaken,pullOver,retreat,roomToBack,turnBack} from './car-drills.js'
import {abandonCar,takeSeat} from './drivers.js'
import {closeDoor,openDoor} from './car-door.js'
import {inView} from './spawn-sight.js'
import {SirenLane} from './siren-lane.js'
import {calling} from './car-horn.js'
import {shutBurning} from './road-fire.js'

// What makes a driver look up: how far it is noticed, how wide an area
// nobody drives into any more, and for how long. Both radii grow with the
// reported size of the event.
const sources={
  collapse:{notice:112,scale:.8,shut:42,grow:.6,seconds:75},
  meteor:{notice:90,scale:1.2,shut:30,grow:1.2,seconds:70},
  impact:{notice:14,scale:3.2,shut:9,grow:1.6,seconds:60},
  blast:{notice:34,scale:2.4,shut:9,grow:1.6,seconds:28},
  petrolBurn:{notice:58,scale:0,shut:24,grow:0,seconds:26},
  petrolBlast:{notice:130,scale:0,shut:46,grow:0,seconds:75},
  gasBurst:{notice:46,scale:6,shut:20,grow:2,seconds:45},
  gasJet:{notice:16,scale:0,shut:7,grow:0,seconds:20},
  cannon:{notice:44,scale:0},
  tankShot:{notice:44,scale:0},
  shatter:{notice:20,scale:1,brief:true},
  slabLand:{notice:15,scale:1,brief:true}
}
const spread=11,most=10
// Only this close to the danger does anyone give up a car, and only so many.
const onFoot=78,deserted=14
// An empty car shuts its lane. A fire engine weaves past one, but not between
// two that stand side by side, or past one beside a crew at work.
const weave=24
// Moves that a driver makes before giving up for a while.
const attempts=4,rest=100
const flash=0xffa426,dim=0x4a170a
// Beyond this distance nobody notices who gets into a car.
const farAway=120
// Smoke ahead stops a driver from here, and the same driver again only after
// a while. Nobody gives up a car for smoke that is further than `smokeNear`.
const smokeAhead=90,smokeNear=45,again=30
// A fire below this height shuts the street around it.
const streetFire=7
// A siren this close behind is more urgent than any smoke ahead.
const siren=60
// Distance from the middle of a junction to its stop lines, the room that a
// driver leaves for the next one behind it, and the hardest braking in m/s².
const stopLine=11.35,gap=7,hard=8.8

// Would this car stand on a junction, or right behind it with no room for the
// next one, if it came to rest this many metres from here?
function onJunction(car,metres=0){
  if(car.quay||car.span)return false
  const rest=(car.axis?car.p.x:car.p.z)*car.sign+metres,half=car.s.z*.5
  const past=rest-Math.round(rest/PITCH)*PITCH
  return past>-stopLine-half&&past<stopLine+half+(metres>0?gap:0)
}

// Drivers near a disaster brake, pull over, back off, turn round or run for
// it. The streets around it are shut for a minute, so they drain instead of
// feeding more cars into the dust.
export class DriverAlarm{
  constructor(arena){
    this.arena=arena
    this.rng=seeded(42034)
    this.zones=[]
    this.nervous=[]
    this.gone=0
    this.scan=0
    this.nextBrief=this.nextHorn=0
    this.sirens=new SirenLane()
  }
  hear(kind,p,size=1){
    const source=sources[kind],{time,cars}=this.arena
    if(!source||!p||!cars)return
    const small=source.brief||kind==='impact'&&size<5
    if(small){
      if(time<this.nextBrief)return
      this.nextBrief=time+.15
    }
    // A hit high on a tower is heard below, but blocks no street by itself.
    if(source.shut&&!small&&(kind==='collapse'||p.y<30))this.shut(p,source.shut+source.grow*Math.min(size,28),source.seconds)
    const notice=source.notice+source.scale*Math.min(size,30)
    for(const car of cars){
      if(car.active||!car.speed||car.abandoned)continue
      const d=Math.hypot(car.p.x-p.x,car.p.z-p.z)
      if(d<notice)this.startle(car,p,d/notice,d)
    }
  }
  // The dust front needs a few seconds to reach the edge of the area.
  shut(p,r,seconds){
    const until=this.arena.time+seconds
    let zone=this.zones.find(z=>Math.hypot(z.x-p.x,z.z-p.z)<Math.max(z.full,r)*.5)
    if(!zone){
      zone={x:p.x,z:p.z,r:Math.min(r,14),full:0,until:0,smoke:false}
      if(this.zones.length>=most)this.zones.shift()
      this.zones.push(zone)
    }
    zone.full=Math.max(zone.full,r)
    zone.until=Math.max(zone.until,until)
    zone.smoke=false
    // Everyone who has not reached a junction yet can still pick another way.
    for(const car of this.arena.cars){
      if(car.active||!car.speed||car.planned==null||car.turn?.committed||car.turn?.travel)continue
      if(Math.hypot(car.p.x-p.x,car.p.z-p.z)<r+PITCH*2&&car.planned-car.along>11.35+car.s.z*.5)car.turn=car.planned=null
    }
    return zone
  }
  startle(car,p,share,d){
    const {nerve}=car,{time}=this.arena,{rng}=this
    if(nerve){
      if(d<Math.hypot(car.p.x-nerve.x,car.p.z-nerve.z)){nerve.x=p.x;nerve.z=p.z}
      nerve.until=Math.max(nerve.until,time+6)
      // Someone who has just driven on looks up again when it goes on nearby.
      if(nerve.mode==='after'&&share<.6){
        nerve.mode='heard'
        nerve.at=time+.15+rng()*.35
      }
      return
    }
    // Round a corner and far away many drivers notice nothing at first.
    if(rng()<share-.4)return
    this.unsettle(car,p.x,p.z).at=time+.12+rng()*.45+d/340
  }
  unsettle(car,x,z){
    const {time}=this.arena,{rng}=this
    car.nerve={x,z,at:time,until:time+7+rng()*6,mode:'heard',temper:rng(),edge:0,bolts:0,smoke:false,
      turnAt:time+1.2+rng()*3.2,leaveAt:time+8+rng()*17,drill:null,lamps:null,box:null,home:null,fetchAt:Infinity}
    this.nervous.push(car)
    return car.nerve
  }
  // Free road up to the edge of a shut area. Inside it nobody drives on
  // toward the centre, while cars on their way out keep going.
  room(car,pos){
    let free=Infinity
    const {zones}=this,half=car.s.z*.5
    for(let i=0;i<zones.length;i++){
      const zone=zones[i],{r}=zone
      const lateral=car.axis?zone.z-car.p.z:zone.x-car.p.x
      if(Math.abs(lateral)>=r)continue
      const centre=(car.axis?zone.x:zone.z)*car.sign-pos
      if(centre<=0||zone.smoke&&this.sirenBehind(car))continue
      let edge=centre-Math.sqrt(r*r-lateral*lateral)-half-(car.serial%5)*.9
      if(edge<0&&Math.abs(lateral)>r*.75)continue
      edge=Math.max(0,edge)
      // Wait at the stop line, never on the junction itself.
      const front=pos+half+edge,crossing=Math.round(front/PITCH)*PITCH
      if(front>crossing-11.35&&front<crossing+11.35+car.s.z){
        const line=crossing-11.35-pos-half
        edge=line>-.2?Math.max(0,line):crossing+11.35+half-pos
      }
      if(car.turn&&car.turn.crossing-12<pos+half+edge)continue
      free=Math.min(free,edge)
    }
    return free
  }
  // Is this block of a street shut to someone who plans to enter it? From
  // within the area only the way out counts as open.
  closed(axis,lane,from,to){
    for(const {x,z,full} of this.zones){
      const lateral=(axis?z:x)-lane,centre=axis?x:z
      const start=Math.hypot(lateral,from-centre)
      const nearest=clamp(centre,Math.min(from,to),Math.max(from,to))
      if(Math.hypot(lateral,nearest-centre)<full&&!(start<full&&Math.hypot(lateral,to-centre)>start+8))return true
    }
    return false
  }
  step(dt){
    const {time}=this.arena,{zones,nervous}=this
    this.sirens.update(this.arena.response?.units,this.arena.trafficGrid,calling(this.arena))
    for(let i=zones.length-1;i>=0;i--){
      const zone=zones[i]
      zone.r=Math.min(zone.full,zone.r+spread*dt)
      if(zone.until<time)zones.splice(i,1)
    }
    for(let i=nervous.length-1;i>=0;i--){
      const car=nervous[i],{nerve}=car
      if(!nerve||car.active||!car.body||nerve.mode==='calm'){
        this.calm(car)
        nervous[i]=nervous.at(-1)
        nervous.pop()
        continue
      }
      const box=nerve.drill?.box??nerve.box
      if(box)this.arena.trafficGrid.push(box)
      this.blink(car,nerve)
    }
    // From here on the grid knows every car that is turning in the road.
    this.watch()
    this.honk()
  }
  // A few drivers per tick see smoke ahead, or notice that nothing moves any
  // more.
  watch(){
    const {cars,trafficGrid:grid,crowd}=this.arena,smoke=crowd?.smoke?.plumes.length?crowd.smoke:null
    this.scan=(this.scan+1)%32
    if(smoke&&!this.scan)this.shutSmoke(smoke.plumes)
    if(this.scan===16&&this.arena.wildfire?.burning)shutBurning(this)
    for(let i=this.scan;i<cars.length;i+=32){
      const car=cars[i]
      if(car.abandoned&&car.nerve&&this.arena.time>car.nerve.fetchAt)this.fetch(car,grid)
      if(car.nerve||car.active||!car.speed||car.quay||smoke&&this.glimpse(car,smoke))continue
      if(car.velocity>.05||!this.stuck(car,grid))continue
      const nerve=this.unsettle(car,car.p.x+(car.axis?car.sign*12:0),car.p.z+(car.axis?0:car.sign*12))
      nerve.mode='wait'
    }
  }
  // The street beside a fire stays shut for as long as it burns. High up in
  // a building it blocks none. A site that is shut already opens on time.
  shutSmoke(plumes){
    const {zones}=this
    for(const {kind,x,z,foot,wide} of plumes){
      if(kind!=='fire'||foot>streetFire)continue
      const zone=zones.find(a=>Math.hypot(a.x-x,a.z-z)<a.full)
      if(zone?.smoke)zone.until=this.arena.time+3
      else if(!zone&&zones.length<most)this.shut({x,z},6+3.2*wide,3).smoke=true
    }
  }
  // Whoever has just seen smoke does not stop for it again at once. Until
  // then the shut street decides.
  glimpse(car,smoke){
    const {time}=this.arena,{x,y,z}=car.p
    if(time<car.warned)return false
    const plume=smoke.ahead(x,y+.6,z,car.axis?car.sign:0,car.axis?0:car.sign,smokeAhead)
    if(!plume||this.sirenBehind(car))return false
    const d=Math.hypot(plume.x-x,plume.z-z),nerve=this.unsettle(car,plume.x,plume.z)
    car.warned=time+again
    nerve.at=time+.2+this.rng()*.6+d/200
    if(d>smokeNear)nerve.temper*=.7
    nerve.smoke=true
    return true
  }
  // An emergency vehicle that is still on its way needs this lane. It can only
  // pass where the opposite one is empty, so nobody stops in front of it.
  sirenBehind(car){
    const units=this.arena.response?.units
    if(!units?.length)return false
    const {axis,sign,p}=car
    for(const {route,stopped,hp,p:at,q} of units){
      if(!route||stopped||hp<=0)continue
      const dx=p.x-at.x,dz=p.z-at.z,ahead=(axis?dx:dz)*sign
      if(ahead<=0||ahead>siren||Math.abs(axis?dz:dx)>6)continue
      if((axis?-2*q.y*q.w:2*q.y*q.y-1)*sign>.5)return true
    }
    return false
  }
  stuck(car,grid){
    if(car.quay)return false
    // Refused through a whole green light, with debris about.
    if(car.refused>2&&!grid.quiet(car))return true
    if(car.obstacle<16||this.zones.length&&this.room(car,car.along)<22)return true
    const lane=grid.lanes[laneIndex(car.street,car.sign)],lead=lane[car.slot]===car?lane[car.slot+1]:null
    return !!lead&&lead.along-car.along<13&&(lead.abandoned||lead.nerve?.mode==='wait'||!!lead.nerve?.drill)
  }
  calm(car){
    if(!car.nerve)return
    this.steady(car,car.nerve)
    car.nerve=null
  }
  // Back to plain lamps. The next updateCar colours the tail lights.
  steady(car,nerve){
    if(!nerve.lamps)return
    // A crash may have put some of them out meanwhile.
    for(const {light,color} of nerve.lamps)if(light.mat===M.GLOW)light.color=color
    nerve.lamps=null
    car.flash=false
    car.braking=undefined
  }
  // Hazard lights: the lamps at all four corners flash amber together.
  blink(car,nerve){
    if(nerve.mode==='heard'||nerve.mode==='flee'){
      this.steady(car,nerve)
      return
    }
    const on=(this.arena.time*1.45+car.serial*.37)%1<.54
    if(nerve.lamps&&car.flash===on)return
    car.flash=on
    nerve.lamps??=car.bodyParts.filter(a=>a.mat===M.GLOW&&Math.abs(a.p.z)>1.5).map(light=>({light,color:light.color}))
    for(const {light,color} of nerve.lamps)light.color=on?flash:light.p.z<0?color:dim
  }
  honk(){
    const {arena,nervous,rng}=this,{time,viewer}=arena
    if(time<this.nextHorn||!nervous.length||!viewer)return
    this.nextHorn=time+.4+rng()*1.9
    const car=nervous[Math.floor(rng()*nervous.length)]
    if(car.abandoned||car.nerve.mode==='heard'||car.p.distanceToSquared(viewer)>95**2)return
    arena.emit('horn',car.p.clone(),1,null,car)
  }
  // Returns true when this module moved the car itself.
  act(car,dt){
    const {nerve}=car,{time,trafficGrid:grid}=this.arena
    if(!nerve)return false
    if(car.abandoned){
      // Across the road the driver may still be inside.
      if(nerve.box&&car.occupied&&time>=nerve.leaveAt)this.leave(car,nerve)
      return true
    }
    // Whoever has stopped for smoke drives on when a siren comes up behind.
    // Only a turn in the road is brought to its end.
    if(nerve.smoke&&nerve.drill?.kind!=='turn'&&nerve.mode!=='after'&&this.sirenBehind(car)){
      nerve.drill=null
      nerve.mode='after'
      car.impactStopUntil=0
    }
    if(nerve.drill){
      if(advanceDrill(car,nerve.drill,dt,grid))this.finish(car,nerve)
      return true
    }
    if(nerve.mode==='heard'){
      if(time>=nerve.at)this.react(car,nerve)
    }else if(nerve.mode==='brake'){
      if(car.velocity<.05)this.choose(car,nerve)
      else if(time>car.impactStopUntil+1)nerve.mode='after'
    }else if(nerve.mode==='wait'){
      if(this.wait(car,nerve))return true
    }else if(time>nerve.until)nerve.mode='calm'
    return false
  }
  finish(car,nerve){
    const {time}=this.arena,{drill}=nerve,turned=drill.kind==='turn'&&!drill.undo
    nerve.drill=null
    nerve.mode=turned?'flee':'wait'
    // After a failed attempt the road has to clear first.
    nerve.turnAt=time+(drill.undo?8:.4)
    if(turned){
      car.obstacle=Infinity
      car.panicUntil=nerve.until=time+5
    }
    if(!drill.wedged)return
    const fx=Math.abs(2*car.q.y*car.q.w),fz=Math.abs(2*car.q.y*car.q.y-1),{x,z}=car.s
    car.abandoned=true
    nerve.box={owner:car,p:car.p,rx:(fx*z+fz*x)*.5,rz:(fz*z+fx*x)*.5,bottom:0}
    nerve.home=drill.home
    nerve.fetchAt=time+140+this.rng()*120
  }
  react(car,nerve){
    const {time}=this.arena,{rng}=this
    const dx=nerve.x-car.p.x,dz=nerve.z-car.p.z
    const ahead=(car.axis?dx:dz)*car.sign,aside=Math.abs(car.axis?dz:dx)
    // Behind or abreast the way out is straight on. A car on a junction
    // clears it first.
    if(ahead<8||ahead<20&&aside>16||car.turn?.committed){
      car.panicUntil=Math.max(car.panicUntil,time+4+4*rng())
      nerve.mode='flee'
      return
    }
    // Nobody stops where others have to cross. They look for a better place
    // for as long as the road ahead lets them.
    if(time<nerve.until&&onJunction(car,car.velocity**2/(2*hard)+.01)){
      nerve.at=time+.05
      return
    }
    car.panicUntil=0
    car.impactStopUntil=time+.9+1.7*rng()
    nerve.mode='brake'
    if(nerve.temper<.45&&car.velocity>4&&!car.turn)nerve.edge=.5+.35*rng()
  }
  choose(car,nerve){
    const {time,trafficGrid:grid}=this.arena,{rng}=this
    const d=Math.hypot(nerve.x-car.p.x,nerve.z-car.p.z)
    nerve.mode='wait'
    if(d<onFoot&&nerve.temper>.7&&!onJunction(car)){
      // Some do not wait to see whether the road ahead stays open.
      nerve.bolts=3
      nerve.leaveAt=time+.4+1.5*rng()
      car.impactStopUntil=nerve.leaveAt+3
    }else if(d<onFoot&&nerve.temper>.28&&!car.quay&&!car.span&&!car.turn?.committed){
      const metres=Math.min(2.5+4*rng(),roomToBack(car,grid))
      if(metres>1.2)nerve.drill=backOff(car,metres)
    }
  }
  wait(car,nerve){
    const {arena,rng}=this,{time,trafficGrid:grid}=arena
    const stuck=this.stuck(car,grid)
    if(car.velocity>.05){
      // Under way again, not just closing up in the queue.
      if(time>car.impactStopUntil+1&&(!stuck||car.velocity>3))nerve.mode='after'
      return false
    }
    if(time>=nerve.leaveAt&&(stuck||nerve.bolts-->0)&&this.leave(car,nerve))return true
    if(!stuck){
      if(time>car.impactStopUntil+1)nerve.mode='after'
      return false
    }
    // Whoever has decided to run for it does not begin to turn the car.
    if(time<nerve.turnAt||nerve.bolts>0)return false
    nerve.turnAt=time+.4+rng()*.5
    if(car.obstacle<2.2&&canRetreat(car,grid)){
      nerve.drill=retreat()
      return true
    }
    // Between two blocked ends of a street nobody goes back and forth all day.
    if(time-car.triedAt>rest)car.tries=0
    if(car.tries>=attempts)return false
    if(canTurnBack(car,grid,arena.response?.units)){
      this.count(car)
      nerve.drill=turnBack(car)
      // The next driver to look must already see the road as taken.
      grid.push(nerve.drill.box)
      return true
    }
    // The last car of a queue makes its own room.
    const metres=Math.min(3.2,roomToBack(car,grid))
    if(metres>2.4&&!isTruck(car)&&!car.quay&&!car.span&&!car.turn?.committed){
      this.count(car)
      nerve.drill=backOff(car,metres)
    }
    return false
  }
  count(car){
    car.tries++
    car.triedAt=this.arena.time
  }
  // Out of the car and away from the danger, if the door opens.
  leave(car,nerve){
    const {arena,rng}=this
    nerve.leaveAt=arena.time+.8+rng()*1.6
    // An empty car on a junction would block four streets for minutes.
    if(this.gone>=deserted||onJunction(car)||this.narrow(car)||Math.hypot(nerve.x-car.p.x,nerve.z-car.p.z)>=onFoot)return false
    const side=abandonCar(arena,car,this.threat(nerve,car))
    if(!side)return false
    this.gone++
    car.abandoned=true
    car.velocity=car.accel=0
    nerve.fetchAt=arena.time+140+rng()*120
    openDoor(car,side)
    return true
  }
  // Is this the only way past something that stays where it is?
  narrow({axis,street,sign,p}){
    const {trafficGrid,response}=this.arena,along=axis?'x':'z',across=axis?'z':'x'
    const near=a=>Math.abs(a.p[along]-p[along])<weave
    return !!trafficGrid?.lanes[laneIndex(street,-sign)]?.some(a=>a.abandoned&&near(a))||
      !!response?.units?.some(u=>u.stopped&&near(u)&&Math.abs(u.p[across]-p[across])<7)
  }
  unseen(car,{p}=car){
    const {arena}=this,{viewer}=arena
    return !!viewer&&(p.distanceToSquared(viewer)>farAway**2||!inView(arena,p,p.y+car.s.y*.4,car))
  }
  // Minutes later the owner is back, when nobody looks. The street would
  // otherwise stay shut for the rest of the game.
  fetch(car,grid){
    const {nerve}=car,{home}=nerve
    if(!this.unseen(car))return
    if(home){
      if(!this.unseen(car,home)||homeTaken(car,home,grid)){
        nerve.fetchAt=this.arena.time+20
        return
      }
      goHome(car,home)
    }
    closeDoor(car)
    if(!car.occupied&&car.driver){
      takeSeat(car,this.arena.score)
      this.gone--
    }
    car.abandoned=false
    nerve.box=null
    nerve.mode='calm'
  }
  threat(nerve,car){
    return car.p.clone().set(nerve.x,car.p.y,nerve.z)
  }
  // Called after a decision has moved the car along its lane.
  steer(car,dt){
    const {nerve}=car,siren=this.sirens.edge(car)
    const edge=nerve&&(nerve.mode==='brake'||nerve.mode==='wait')?nerve.edge:0
    pullOver(car,Math.max(edge,siren),dt,siren>0,this.arena.trafficGrid)
  }
}
