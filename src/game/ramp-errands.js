import {UP,quat,seeded,vec} from './common.js'
import {HAUL,TOW} from './crowd-haul.js'
import {layWay,nearestOn} from './ramp-path.js'
import {FLOOR,STANDS,figures,tailRoad,toWorld} from './ramp-plan.js'
import {RAMP} from './ramp-boxes.js'

// Who drives on the service roads of the apron without belonging to a stand: two buses
// between the hall and the stands without a bridge, the airport police on its round, and
// the yellow car that shows a plane the way to its stand. When the reactor calls, buses
// fetch everybody who works outside.
const rng=seeded(60607)
// The road in front of the noses of R1 to R4, and back to the east end of the hall.
// Right-hand traffic, and a wide turn at both ends.
const SOUTHWARD=955,NORTHWARD=959,OUTWARD=695.9,INWARD=692.1
// The only road from bay to bay: the piers are closed on the ground floor, and aircraft
// are parked in front of them. It runs between those and the taxiway.
const WESTWARD=922,EASTWARD=926.5
const ROUND=[[900,INWARD],[866,INWARD],[853,INWARD,5],[849,700,6],[857,707,6],[867,702,6],[872,OUTWARD,6],[SOUTHWARD,OUTWARD,7],[SOUTHWARD,906,9],[948,921,7],[953,934,6.5],[963,930,6.5],[NORTHWARD,910,9],[NORTHWARD,INWARD,7],[900,INWARD]]
// The police goes once around both piers.
const BEAT=[[900,OUTWARD],[SOUTHWARD,OUTWARD,7],[SOUTHWARD,WESTWARD,7],[394,WESTWARD,8],[383,917,6],[373,924.5,6],[383,932,6],[394,EASTWARD,8],[NORTHWARD,EASTWARD,7],[NORTHWARD,INWARD,7],[866,INWARD],[853,INWARD,5],[849,700,6],[857,707,6],[867,702,6],[872,OUTWARD,6],[900,OUTWARD]]
const AHEAD=30                       // metres in front of the nose
const BUS=RAMP.apronbus.size[2]
const near=(a,b,r)=>(a.x-b.x)**2+(a.z-b.z)**2<r*r
const LANES={P1:362,P2:610,P3:870}
// Where the yellow car goes when its plane has turned off. There is no way through a pier.
const AFTER={P1:[[362,708,8],[350,694,7],[306,694,8],[288,705.5,8],[150,705.5]],P2:[[610,692.8]],P3:[[870,708,8],[882,OUTWARD,7],[940,OUTWARD]]}
// Who waits beside the control tower for work, and for somebody who likes to drive.
const PARKED=[['deicer',-51,633,{boom:{up:.62,yaw:2.5}}],['deicer',-45,633],['airstairs',-39.4,631.6],['pushback',-33,632.4],['service',-26.8,632.6]]
const turned=quat()
// The way of a bus that fetches a crew: along the yard, past the stand, and by the road
// in front of the piers to the track along the fence.
const EXIT=[[984,EASTWARD,10],[984,1330]]
const rescueWay=stand=>{
  const road=tailRoad(stand)
  if(road)return [[road-88,OUTWARD],[road-1.8,OUTWARD,8],[road-1.8,EASTWARD,8],...EXIT]
  if(stand.x>900)return [[850,OUTWARD],[SOUTHWARD,OUTWARD,8],[SOUTHWARD,EASTWARD,8],...EXIT]
  return [[Math.max(stand.x-110,-750),707],[284,707,9],[284,EASTWARD,10],...EXIT]
}
const rescueStop=stand=>{
  const road=tailRoad(stand)
  return road?[road-1.8,stand.z]:stand.x>900?[SOUTHWARD,stand.z]:[stand.x,707]
}

export class Errands{
  constructor(ramp){
    Object.assign(this,{ramp,arena:ramp.arena,buses:[],parked:[],police:null,guide:null,people:[],apron:this,hp:1,p:vec(900,FLOOR,780),rescue:[],next:0,hour:0})
  }
  get fleet(){return this.ramp.fleet}
  get stands(){return this.arena.airtraffic?.stands}

  // ---- once in a while ----
  watch(eye){
    const close=near(eye,{x:930,z:780},300),{ramp,fleet}=this
    if(close&&!this.buses.length&&!ramp.closed)for(const s of [0,1])this.buses.push(this.bus(s))
    if(!close&&this.buses.length){for(const b of this.buses)fleet.drop(b.unit);this.buses.length=0}
    const yard=near(eye,{x:-40,z:632},this.parked.length?330:290)
    if(yard&&!this.parked.length)for(const [kind,x,z,more] of PARKED)this.parked.push(fleet.add(kind,{x,z},Math.PI,{...more}))
    else if(!yard&&this.parked.length){for(const u of this.parked)fleet.drop(u);this.parked.length=0}
    const beat=near(eye,{x:680,z:790},430)
    if(beat&&!this.police){
      const way=this.beat??=layWay(BEAT,6),s=nearestOn(way,...[eye.x<680?900:420,EASTWARD]).s
      this.police=this.place('car',way,s,{paint:0xeef0ee,top:8.5,rank:'police'})
    }else if(!beat&&this.police){fleet.drop(this.police);this.police=null}
    if(this.police&&!this.police.gone&&fleet.idle(this.police)&&!ramp.closed){
      const u=this.police,{long}=u.loop
      if(u.s>=long-.1)u.s=0
      fleet.send(u,{way:u.loop,from:u.s,to:long})
    }
    for(const b of this.buses)if(!b.unit.gone)this.service(b)
    this.lead(eye)
    if(ramp.grounded)this.fetch()
  }
  place(kind,way,s,more){
    const u=this.fleet.add(kind,{x:way.x[0],z:way.z[0]},0,more)
    u.loop=way
    u.way=way
    u.s=u.goal=s
    this.fleet.pose(u)
    u.way=null
    return u
  }

  // ---- the buses ----
  bus(i){
    const way=this.round??=layWay(ROUND,7),s=i?way.long*.55:1
    return {unit:this.place('apronbus',way,s,{top:8}),state:'drive',until:0,stand:null,trips:i,seats:0}
  }
  // The next stand on the way where a plane without a bridge waits for it.
  service(b){
    const {unit}=b,{time}=this.arena,{fleet}=this
    if(b.state==='stop'){
      if(time<b.until||this.people.some(a=>a.bus===b&&!a.done)&&time<b.until+25)return
      b.state='drive'
    }
    if(!fleet.idle(unit)||this.ramp.closed)return
    if(b.stand){
      this.board(b,b.stand)
      Object.assign(b,{state:'stop',stand:null,until:time+9})
      return
    }
    const {long}=unit.loop
    if(unit.s>=long-.1)unit.s=0
    let best=long,stand=null
    for(const spot of this.stands?.values()??[]){
      if(spot.state!=='docked'||!/^R/.test(spot.stand.id)||spot.plane.type==='bizjet')continue
      const s=(spot.at??=nearestOn(unit.loop,SOUTHWARD,spot.stand.z-7).s)
      if(s>unit.s+4&&s<best&&!this.buses.some(o=>o!==b&&(o.stand===spot||o.state==='stop'&&Math.abs(o.unit.s-s)<BUS+4))){best=s;stand=spot}
    }
    b.stand=stand
    fleet.send(unit,{way:unit.loop,from:unit.s,to:best})
  }
  // Passengers walk between the foot of the stairs and the bus, out of the plane first.
  board(b,spot){
    const {crowd}=this.arena,{stand,plane}=spot
    if(!crowd||!near(this.ramp.eye,stand,130))return
    const f=figures(plane.type),foot=f.type==='narrow'?[-f.r-RAMP.airstairs.size[2]-.7,f.doors[0]]:[-f.r-1.6,f.doors[0]],stairs=toWorld(stand,...foot)
    const out=b.trips++%2===0,u=b.unit,side=u.car.s.x*.5+.55
    for(let i=0;i<9&&crowd.people.length<crowd.maxPeople-12;i++){
      const door={x:u.car.p.x-side,z:u.car.p.z+[-4.4,0,4.2][i%3]},from=out?stairs:door,to=out?door:stairs,wait=i*1.35
      const a=crowd.add(vec(from.x+(rng()-.5)*.5,FLOOR,from.z+(rng()-.5)*.5),'civilian',null,rng,null,'traveller')
      a.role='ramp'
      a.unit=this
      a.bus=b
      a.done=false
      a.way=vec(to.x,FLOOR,to.z)
      a.after=this.arena.time+wait
      a.tow=a.style.haul===HAUL.CASE?TOW.PULL:0
      this.people.push(a)
    }
  }
  // From the crowd, every step.
  steer(a,dt,wish){
    wish.set(0,0,0)
    if(a.panic>0&&!a.runs){a.bus=null;this.arena.crowd.retreat(a,a.threat);return}
    if(this.arena.time<a.after||a.done)return
    const x=a.way.x-a.p.x,z=a.way.z-a.p.z,d=Math.hypot(x,z)
    if(d<.7){a.done=true;return}
    a.goal=a.way
    wish.set(x,0,z).setLength(a.runs?3.7:Math.min(1.4,.4+1.8*d))
    this.arena.crowd.avoid(a,wish,false)
    wish.clampLength(0,a.runs?4:2)
  }

  // ---- the yellow car ----
  // It waits beside the taxiway for a plane that turns into the lane between the piers,
  // drives in front of it as far as its stand, and goes on to the yard.
  lead(eye){
    const {fleet,arena,guide}=this
    if(guide){
      const {unit}=guide
      if(unit.gone||!near(eye,unit.car.p,420)||guide.done&&fleet.idle(unit)&&!near(eye,unit.car.p,45)){fleet.drop(unit);this.guide=null}
      return
    }
    for(const plane of arena.airtraffic?.planes??[]){
      const x=LANES[plane.stand?.lane]
      if(plane.state!=='taxi'||!x||this.ramp.closed||!plane.stand.pier||!near(eye,plane.stand,330))continue
      const left=plane.path.long-plane.s
      if(left<170||left>520)continue
      const side=plane.p.x<x?8:-8,z=plane.stand.z,way=layWay([[x+side,937],[x+side,922,8],[x,903,8],[x,z,10],...AFTER[plane.stand.lane]],9)
      const unit=fleet.add('suv',{x:x+side,z:937},0,{paint:0xf0c020,top:11,rank:'follow',loose:true})
      this.guide={unit,plane,way,lane:x,sent:false,done:false}
      return
    }
  }
  guideStep(){
    const g=this.guide
    if(!g||g.unit.gone||g.done)return
    const {unit,plane}=g,aside=Math.abs(plane.p.x-g.lane),{z}=unit.car.p
    if(!g.sent){
      if(plane.gone||plane.state!=='taxi')g.done=true
      // Off it goes, while the plane is still on the taxiway.
      else if(aside<88){g.sent=true;this.fleet.send(unit,{way:g.way,from:0,to:g.way.long,top:11})}
      return
    }
    // Thirty metres in front of the nose, and away as soon as the plane turns off.
    const ahead=Math.cos(2*Math.atan2(plane.q.y,plane.q.w)),nose=plane.p.z-ahead*figures(plane.type).long*.5
    if(plane.gone||plane.state!=='taxi'||z<890&&aside>12){g.done=true;unit.pace=11;return}
    unit.pace=Math.max(.3,Math.min(11,Math.abs(plane.speed)+(AHEAD-nose+z)*.3))
  }

  // ---- the reactor ----
  // One bus for every crew out there. It drives up behind the stand, they run to it, and
  // it leaves the field by the track along the fence.
  fetch(){
    const {ramp,rescue,fleet,arena}=this
    for(const b of this.buses)b.unit.urgent=true
    for(const turn of ramp.turns.values()){
      const {gang,stand}=turn
      if(!gang||!gang.people.some(a=>a.unit===gang)||rescue.some(r=>r.gang===gang))continue
      const way=layWay(rescueWay(stand),9)
      // One after the other, if two come from the same side.
      if(rescue.some(r=>!r.unit.gone&&near(r.unit.car.p,{x:way.x[0],z:way.z[0]},18)))continue
      const stop=nearestOn(way,...rescueStop(stand)).s,unit=this.place('apronbus',way,0,{top:12,urgent:true,loose:true})
      fleet.send(unit,{way,from:0,to:stop,top:12})
      rescue.push({gang,unit,way,state:'coming',until:0})
    }
    for(const r of rescue){
      const {unit,gang}=r
      if(unit.gone)continue
      if(r.state==='coming'&&fleet.idle(unit)){r.state='loading';r.until=arena.time+30}
      if(r.state==='loading'){
        const {p}=unit.car
        for(const a of gang.people)if(a.unit===gang&&!a.dead){
          const long=rng()*8-4,wide=unit.car.s.x*.5+.5
          // The doors are on both sides, they take the nearer one.
          turned.setFromAxisAngle(UP,2*Math.atan2(unit.car.q.y,unit.car.q.w))
          const door=vec(wide,0,long).applyQuaternion(turned).add(p),other=vec(-wide,0,long).applyQuaternion(turned).add(p)
          a.way=(door.distanceToSquared(a.p)<other.distanceToSquared(a.p)?door:other).setY(FLOOR)
          Object.assign(a,{unit:this,bus:r,done:false,runs:true,after:0})
          this.people.push(a)
        }
        if(!this.people.some(a=>a.bus===r&&!a.done&&!a.dead)||arena.time>r.until){r.state='away';fleet.send(unit,{way:r.way,from:unit.s,to:r.way.long,top:14})}
      }else if(r.state==='away'&&fleet.idle(unit)&&!near(this.ramp.eye,unit.car.p,120))fleet.drop(unit)
    }
  }
  // ---- every step, after the crowd ----
  step(){
    const {people}=this,{crowd}=this.arena
    for(let i=people.length-1;i>=0;i--){
      const a=people[i]
      if(a.unit===this&&!a.done&&!a.dead)continue
      if(a.done&&!a.dead&&crowd){const k=crowd.people.indexOf(a);if(k>=0)crowd.remove(k)}
      people.splice(i,1)
    }
    this.guideStep()
  }
  dispose(){
    const {fleet}=this
    for(const u of [...this.buses.map(b=>b.unit),this.police,this.guide?.unit,...this.parked,...this.rescue.map(r=>r.unit)])if(u)fleet.drop(u)
    this.buses.length=this.rescue.length=this.parked.length=0
    this.police=this.guide=null
  }
}
// Every way that is driven here, for whoever wants to know that they are free.
export const ways=()=>({round:layWay(ROUND,7),beat:layWay(BEAT,6),...Object.fromEntries(Object.entries(AFTER).map(([lane,end])=>['guide '+lane,layWay([[LANES[lane],903],[LANES[lane],760],...end],9)])),
  ...Object.fromEntries(STANDS.map(stand=>['rescue '+stand.id,layWay(rescueWay(stand),9)]))})
