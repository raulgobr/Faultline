import {MAT as M,PITCH,clamp,seeded,vec} from './common.js'
import {laneIndex} from './road-course.js'
import {advanceDrill,backOff,canRetreat,canTurnBack,goHome,pullOver,retreat,roomToBack,turnBack} from './car-drills.js'
import {abandonCar,takeSeat} from './drivers.js'
import {closeDoor,openDoor} from './car-door.js'

// What makes a driver look up: how far it is noticed, how wide an area
// nobody drives into any more, and for how long. Both radii grow with the
// reported size of the event.
const sources={
  collapse:{notice:112,scale:.8,shut:42,grow:.6,seconds:75},
  meteor:{notice:90,scale:1.2,shut:30,grow:1.2,seconds:70},
  impact:{notice:14,scale:3.2,shut:9,grow:1.6,seconds:60},
  blast:{notice:34,scale:2.4,shut:9,grow:1.6,seconds:28},
  cannon:{notice:44,scale:0},
  shatter:{notice:20,scale:1,brief:true},
  slabLand:{notice:15,scale:1,brief:true}
}
const spread=11,most=10
// Only this close to the danger does anyone give up a car, and only so many.
const onFoot=78,deserted=44
const flash=0xffa426,dim=0x4a170a
// Beyond this distance nobody notices who gets into a car.
const farAway=170
const sight=vec()

// Drivers near a disaster brake, pull over, back off, turn round or run for
// it. The streets around it are shut for a minute, so they drain instead of
// feeding more cars into the dust.
export class DriverAlarm{
  constructor(arena){
    this.arena=arena
    this.rng=seeded(41057)
    this.zones=[]
    this.nervous=[]
    this.gone=0
    this.scan=0
    this.nextBrief=this.nextHorn=0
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
      zone={x:p.x,z:p.z,r:Math.min(r,14),full:0,until:0}
      if(this.zones.length>=most)this.zones.shift()
      this.zones.push(zone)
    }
    zone.full=Math.max(zone.full,r)
    zone.until=Math.max(zone.until,until)
    // Everyone who has not reached a junction yet can still pick another way.
    for(const car of this.arena.cars){
      if(car.active||!car.speed||car.planned==null||car.turn?.committed||car.turn?.travel)continue
      if(Math.hypot(car.p.x-p.x,car.p.z-p.z)<r+PITCH*2&&car.planned-car.along>11.35+car.s.z*.5)car.turn=car.planned=null
    }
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
    car.nerve={x,z,at:time,until:time+7+rng()*6,mode:'heard',temper:rng(),edge:0,bolts:0,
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
      if(centre<=0)continue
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
    for(let i=zones.length-1;i>=0;i--){
      const zone=zones[i]
      zone.r=Math.min(zone.full,zone.r+spread*dt)
      if(zone.until<time)zones.splice(i,1)
    }
    this.watch()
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
    this.honk()
  }
  // A few drivers per tick notice that nothing moves any more.
  watch(){
    const {cars,trafficGrid:grid}=this.arena
    this.scan=(this.scan+1)%32
    for(let i=this.scan;i<cars.length;i+=32){
      const car=cars[i]
      if(car.abandoned&&car.nerve&&this.arena.time>car.nerve.fetchAt&&this.unseen(car))this.fetch(car,grid)
      if(car.nerve||car.active||!car.speed||car.quay||car.velocity>.05||!this.stuck(car,grid))continue
      const nerve=this.unsettle(car,car.p.x+(car.axis?car.sign*12:0),car.p.z+(car.axis?0:car.sign*12))
      nerve.mode='wait'
    }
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
    car.panicUntil=0
    car.impactStopUntil=time+.9+1.7*rng()
    nerve.mode='brake'
    if(nerve.temper<.45&&car.velocity>4&&!car.turn)nerve.edge=.5+.35*rng()
  }
  choose(car,nerve){
    const {time,trafficGrid:grid}=this.arena,{rng}=this
    const d=Math.hypot(nerve.x-car.p.x,nerve.z-car.p.z)
    nerve.mode='wait'
    if(d<onFoot&&nerve.temper>.7){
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
    if(time<nerve.turnAt)return false
    nerve.turnAt=time+.4+rng()*.5
    if(canTurnBack(car,grid,arena.response?.units)){
      nerve.drill=turnBack(car)
      // The next driver to look must already see the road as taken.
      grid.push(nerve.drill.box)
      return true
    }
    if(car.obstacle<2.2&&canRetreat(car,grid)){
      nerve.drill=retreat()
      return true
    }
    // The last car of a queue makes its own room.
    const metres=Math.min(3.2,roomToBack(car,grid))
    if(metres>2.4&&!car.quay&&!car.span&&!car.turn?.committed)nerve.drill=backOff(car,metres)
    return false
  }
  // Out of the car and away from the danger, if the door opens.
  leave(car,nerve){
    const {arena,rng}=this
    nerve.leaveAt=arena.time+.8+rng()*1.6
    if(this.gone>=deserted||Math.hypot(nerve.x-car.p.x,nerve.z-car.p.z)>=onFoot)return false
    const side=abandonCar(arena,car,this.threat(nerve,car))
    if(!side)return false
    this.gone++
    car.abandoned=true
    car.velocity=car.accel=0
    nerve.fetchAt=arena.time+140+rng()*120
    openDoor(car,side)
    return true
  }
  // Hidden behind a building at both ends, or a long way off.
  unseen(car){
    const {viewer,physics}=this.arena
    if(!viewer)return false
    if(car.p.distanceToSquared(viewer)>farAway**2)return true
    for(const end of [-.45,.45]){
      sight.set(0,car.s.y*.4,car.s.z*end).applyQuaternion(car.q).add(car.p).sub(viewer)
      const d=sight.length(),hit=physics.ray(viewer,sight.multiplyScalar(1/d),d-.5,car)
      if(!hit||hit.obj?.vehicle)return false
    }
    return true
  }
  // Minutes later the owner is back, when nobody looks. The street would
  // otherwise stay shut for the rest of the game.
  fetch(car,grid){
    const {nerve}=car,{home}=nerve
    if(home){
      if(this.taken(car,home,grid)){
        nerve.fetchAt=this.arena.time+20
        return
      }
      goHome(car,home)
    }
    closeDoor(car)
    if(!car.occupied&&car.driver){
      takeSeat(car)
      this.gone--
    }
    car.abandoned=false
    nerve.box=null
    nerve.mode='calm'
  }
  // Is somebody or something else where this car began its turn?
  taken(car,{p,sign},grid){
    const side=car.axis?'z':'x',key=car.axis?'x':'z',at=p[key]*sign,long=car.s.z*.5,wide=car.s.x*.5
    return grid.lanes[laneIndex(car.street,sign)].some(c=>c!==car&&Math.abs(c.along-at)<c.s.z*.5+long+.6)||
      grid.streets[car.street].some(h=>h.owner!==car&&h.bottom<=car.s.y&&
        Math.abs(h.p[key]-p[key])<(car.axis?h.rx:h.rz)+long&&Math.abs(h.p[side]-p[side])<(car.axis?h.rz:h.rx)+wide)
  }
  threat(nerve,car){
    return car.p.clone().set(nerve.x,car.p.y,nerve.z)
  }
  // Called after a decision has moved the car along its lane.
  steer(car,dt){
    const {nerve}=car
    pullOver(car,nerve&&(nerve.mode==='brake'||nerve.mode==='wait')?nerve.edge:0,dt)
  }
}
