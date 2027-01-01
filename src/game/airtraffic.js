import {clamp,quat,seeded,vec} from './common.js'
import {STANDS} from './airfield-plan.js'
import {makeAirliner} from './airliner-models.js'
import {newPose} from './airliner-draw.js'
import {TYPES} from './airliner-types.js'
import {AGAIN,ALLEYS,BACK,EXITS,TOUCH,airlinesOf,arrivalPath,departurePath,fits,onTaxiway,paceOf,typesFor} from './airtraffic-plan.js'
import {AIR,MOVING,advance,dress,seat} from './airtraffic-motion.js'
import {clearance,exitFor,goRound,leave,makeAlleys,makeStrips,mayStart,readyToLand,release} from './airtraffic-control.js'
import {begin} from './airtraffic-begin.js'
import {Damage} from './airtraffic-damage.js'
import {Watch} from './airtraffic-watch.js'
import {drawTraffic} from './airtraffic-view.js'

// Airliners that land, taxi to their stands, are turned round there, and take off again.
// arena.airtraffic, a system of systems.js:
//   planes   everybody who moves, and everybody who is parked. Each is an airliner of
//            airliner-models.js with id, type, livery, p (the ground below its middle),
//            q, speed (m/s, below zero behind a tug) and
//     state  approach, around (goes round), landed, taxi, docked, pushback, starting,
//            taxiout, lineup, takeoff, climb, leaving (to another airport), halt (it was
//            hit and stops). One that breaks leaves the list, see airtraffic-damage.js
//     stand  its entry of STANDS, or null
//     ready  the time at which it may leave. Whoever still works at it may set `busy`
//   stands   Map(id -> {stand,plane,state,since}), state free, arriving, docked, leaving
//            or blocked (a wreck stands there)
//   strips   the two runways: {id,z,blocks}, blocks are places x that are not free
//   shut     what nobody can get through: A, a crossing (200, 560, 920) or a lane
//   closed   null or why: reactor, airspace, flood, storm, dark, runway, taxiway, called, and
//            for the rest of the run tower or fallen
//   divert(reason)   nobody lands any more until reopen(). 'reactor': everybody leaves, and
//                    it opens by itself when that is over
//   near(p,r)        planes on the ground or in the air within r metres
//   damage.harm(plane,amount,p,dir)   a hit at p; full(plane) is its whole strength
// Events: touchdown, takeoff (p,size,dir,plane), planeHit (an engine burns), planeFall (it
// goes down), planeCrash(p,size,v,wreck).
const OWN=14                        // metres between a stand and the one that has its place there
const PARKED=18,EXTRA=1             // stands that are taken most of the time, and a few more before the first have left
const TURN=[90,150]                 // seconds of work at a stand
const PACE=.25                      // seconds between two looks of the tower
const ASKS=.09                      // seconds between two questions to the tower
const CLOSE=320,SEEN=1100           // metres beyond which nobody sees a flap move in every step, and at all
const APART=[27,43]                 // seconds until the runway is free again: at least, and metres a second on it
const QUEUES=20                     // seconds at the line after which nobody else is sent for
const LOOKS=3                       // seconds until somebody else may turn up over the sea
const SHARED=2.1                    // as often as that, if there is only one runway for both
const PUSHES=[42,58]
const ROOM=3                        // stands that have to be free before another one is sent for
const NEXT_TRY=6
const HURRY=9                       // seconds between two when everybody has to leave

// Seconds until one that is `left` metres in front of the runway is down, see fly().
const SLOWS=2600
function untilDown(type,left){
  const {land,climb}=paceOf(type)
  return left<SLOWS?left/land:(left-SLOWS)/climb+climb-land+(SLOWS-(climb*climb-land*land)*.5)/land
}

export class AirTraffic{
  constructor(arena,player){
    Object.assign(this,{name:'airtraffic',arena,player,planes:[],stands:new Map(),strips:makeStrips(),alleys:makeAlleys(),shut:new Set(),spare:[],
      time:0,closed:null,nextLook:0,nextArrival:0,nextPush:25,serial:0,ways:0,lookout:null})
    this.rng=seeded(77041)
    for(const stand of STANDS)this.stands.set(stand.id,{stand,plane:null,state:'free',since:this.time})
    this.damage=new Damage(this)
    this.watch=new Watch(this)
    this.fill()
    begin(this)
  }
  range(a,b){return a+(b-a)*this.rng()}
  pick(list){return list[Math.floor(this.rng()*list.length)]}

  // ---- who there is ----
  make(type){
    const livery=this.pick(airlinesOf(type)),k=this.spare.findIndex(o=>o.type===type&&o.livery===livery)
    const plane=k>=0?this.spare.splice(k,1)[0]:makeAirliner(type,livery)
    const t=TYPES[type]
    return Object.assign(plane,{id:++this.serial,p:vec(),q:quat(),was:{p:vec(),q:quat()},pose:Object.assign(plane.pose??newPose(),newPose()),
      state:'docked',stand:null,speed:0,v:0,last:0,h:0,vy:0,pitch:0,bank:0,s:0,k:0,next:0,since:0,pushed:0,stop:Infinity,asked:-Infinity,worn:0,waits:0,tries:0,
      clock:this.range(0,60),hp:strength(t),on:false,joined:0,gate:null,across:null,down:-Infinity,slot:60,cleared:false,aborted:false,rush:false,climbing:false,busy:false,dead:false,gone:false,flames:0,solid:null,ready:0})
  }
  // Every second stand or so has somebody on it, of every kind.
  fill(){
    // The gates of the old terminal have aeroplanes of their own, which never leave.
    for(const s of this.arena.structures?.list??[])if(s.category==='aircraft')for(const spot of this.stands.values())
      if((s.p.x-spot.stand.x)**2+(s.p.z-spot.stand.z)**2<OWN*OWN)Object.assign(spot,{state:'blocked',resident:s})
    const list=[...this.stands.values()].filter(a=>a.state==='free'),residents=this.stands.size-list.length
    for(let i=list.length-1;i>0;i--){
      const k=Math.floor(this.rng()*(i+1));[list[i],list[k]]=[list[k],list[i]]
    }
    // The largest and the freight are there from the start.
    list.sort((a,b)=>(b.stand.size==='heavy')-(a.stand.size==='heavy'))
    for(const spot of list.slice(0,PARKED+EXTRA-residents)){
      const plane=this.make(this.pick(typesFor(spot.stand)))
      this.park(plane,spot)
      spot.since-=this.range(0,240)
      plane.ready=spot.since+this.range(...TURN)
      this.planes.push(plane)
    }
  }
  park(plane,spot){
    const {stand}=spot
    Object.assign(spot,{plane,state:'docked',since:this.time})
    Object.assign(plane,{state:'docked',stand,speed:0,v:0,h:0,vy:0,pitch:0,bank:0,since:0,path:null,on:false,aborted:false,waits:0,gate:null,ready:this.time+this.range(...TURN)})
    seat(plane,stand,stand.yaw)
    const alley=this.alleys[stand.lane]
    if(alley.plane===plane)alley.plane=null
  }

  // ---- arrivals and departures ----
  arrive(){
    const free=[...this.stands.values()].filter(a=>this.open(a))
    if(free.length<ROOM||this.closed){this.nextArrival=this.time+NEXT_TRY;return null}
    const spot=this.quietest(free),{stand}=spot,type=this.pick(typesFor(stand)),plane=this.make(type)
    const exit=exitFor(this,type,stand),path=arrivalPath(type,stand,exit,this.lands()),slot=this.slot(exit)
    if(this.meets(this.time+untilDown(type,path.touch),slot,path.runway)){this.spare.push(plane);this.nextArrival=this.time+LOOKS;return null}
    Object.assign(spot,{plane,state:'arriving',since:this.time})
    Object.assign(plane,{stand,path,slot,state:'approach',v:paceOf(type).climb,h:170,since:0})
    plane.pose.gear=0
    this.nextArrival=this.time+LOOKS
    this.planes.push(plane)
    this.settle(plane)
    return plane
  }
  // Seconds for which one that lands keeps the runway to itself. With only one runway
  // those who start need room between those who land.
  slot(exit){
    return Math.max(50,APART[0]+(exit-TOUCH)/APART[1])*this.range(1,1.16)*(1+(this.arena.weather?.storm??0)*.5)*(this.strips.some(a=>a.blocks.length)?SHARED:1)
  }
  // Whether landing at the time `lands` comes too close to anybody else who uses that
  // runway: also to one that goes round, and one that is down already.
  meets(lands,slot,runway){
    for(const o of this.planes){
      const {state,path}=o
      if(path?.runway!==runway)continue
      if(state==='lineup'||state==='taxiout'&&o.next>=path.gates.length)return true
      // Whoever has waited at the line for long gets a gap between those who land.
      if(state==='taxiout'&&o.waits&&o.next===path.gates.length-1&&this.time-o.waits>QUEUES)return true
      if(state!=='landed'&&state!=='taxi'&&state!=='approach'&&state!=='around')continue
      const later=lands-(state==='landed'||state==='taxi'?o.down:this.time+untilDown(o.type,path.touch-o.s))
      if(later>=0?later<o.slot:-later<slot)return true
    }
    return false
  }
  // A free stand on a lane where the fewest others come and go.
  quietest(free){
    let best=null,least=Infinity
    for(const spot of free){
      let n=this.rng()
      for(const o of this.planes)if(o.stand?.lane===spot.stand.lane&&o.state!=='docked')n+=1.5
      if(n<least){least=n;best=spot}
    }
    return best
  }
  full(plane){return strength(TYPES[plane.type])}
  settle(plane){
    advance(plane,Infinity,1e-3)
    plane.was.p.copy(plane.p)
    plane.was.q.copy(plane.q)
  }
  // The one that has stood there longest and is done goes next.
  depart(hurry=false){
    let best=null,least=Infinity
    for(const spot of this.stands.values()){
      const {plane}=spot
      if(spot.state!=='docked'||plane.busy&&!hurry||this.time<plane.ready&&!hurry)continue
      const {lane}=spot.stand
      if(this.alleys[lane].plane||this.shut.has(lane)||!hurry&&this.expected(lane))continue
      if(spot.since<least){least=spot.since;best=spot}
    }
    if(best)this.push(best)
    return best
  }
  expected(lane){
    for(const o of this.planes)if(o.stand?.lane===lane&&(o.state==='taxi'||o.state==='landed'))return true
    return false
  }
  push(spot){
    const {plane,stand}=spot
    plane.path=departurePath(plane.type,stand,this.departs(),this.ways++)
    Object.assign(plane,{state:'pushback',since:0,pushed:0,s:0,k:0,next:0,v:0,rush:this.closed==='reactor'})
    Object.assign(spot,{state:'leaving',since:this.time})
    this.alleys[stand.lane].plane=plane
  }
  // Something lies ahead on the runway. A run that has only just begun is given up, and
  // whoever waits at its beginning makes room: both roll on slowly, leave the runway in
  // front of the obstacle if they can, and go round to the line once more.
  abort(plane){
    const {type,path:{runway}}=plane,{x}=plane.p,past=x+plane.v**2/(2*paceOf(type).stop)+60
    const wall=Math.min(...this.strips.find(a=>a.runway===runway).blocks.filter(b=>b>x))-60,list=EXITS.filter(a=>a>=past&&!this.shut.has(a))
    const exit=list.find(a=>a<wall)??list[0]
    if(!exit)return
    const path=arrivalPath(type,BACK,exit,runway)
    path.gates=path.gates.filter(g=>g.kind!=='alley')
    Object.assign(plane,{stand:BACK,path,s:path.touch+x-TOUCH,k:0,next:0,waits:0,on:false,cleared:true,aborted:true,saw:-1})
    this.enter(plane,'landed')
  }
  // It is on taxiway A, and from there on one of those that leave.
  again(plane){
    const path=departurePath(plane.type,AGAIN,this.departs(),this.ways++)
    Object.assign(plane,{stand:AGAIN,path,s:onTaxiway(path,plane.p.x),k:0,next:1,aborted:false,saw:-1})
    this.enter(plane,'taxiout')
  }
  // Something lies in the lane of its stand: whoever is still in front of it goes elsewhere.
  reroute(plane){
    const {type,path,state}=plane
    if(state!=='landed'&&state!=='taxi'||plane.aborted||!this.barring(plane.stand.lane))return
    const old=this.stands.get(plane.stand.id),done=plane.s-path.touch
    for(const spot of this.stands.values()){
      if(!this.open(spot)||!fits(type,spot.stand)||ALLEYS[spot.stand.lane].into>=path.exit)continue
      // Up to the corner into the lane both ways are the same.
      const way=arrivalPath(type,spot.stand,path.exit,path.runway),s=way.touch+done,lane=way.gates.findIndex(g=>g.kind==='alley')
      if(way.gates[lane].s<s+40)continue
      if(old.plane===plane)Object.assign(old,{plane:null,state:'free',since:this.time})
      Object.assign(spot,{plane,state:'arriving',since:this.time})
      Object.assign(plane,{stand:spot.stand,path:way,s,k:0,waits:0,saw:-1,next:way.gates.filter(g=>g.s<s).length})
      return
    }
  }
  // The runway for take-offs, or the other one while something lies on it.
  // When everybody flees both are used in turn: nobody lands any more.
  departs(){
    const [north,south]=this.strips
    if(this.closed==='reactor'&&!north.blocks.length&&!south.blocks.length)return this.strips[this.ways%2].runway
    return (north.blocks.length&&!south.blocks.length?south:north).runway
  }
  lands(){return (this.strips[1].blocks.length&&!this.strips[0].blocks.length?this.strips[0]:this.strips[1]).runway}
  // Nobody gets through this lane: a wreck stands in it, or a piece of a building lies there.
  barring(lane){return !!this.alleys[lane].plane?.lost||this.shut.has(lane)}
  open(spot){return spot.state==='free'&&!this.barring(spot.stand.lane)}
  // Stands that are of no use at the moment.
  barred(){
    let n=0
    for(const spot of this.stands.values())if(!spot.resident&&(spot.state==='blocked'||spot.state==='free'&&!this.open(spot)))n++
    return n
  }
  taken(){
    let n=0
    for(const spot of this.stands.values())if(spot.state==='docked'||spot.state==='arriving'||spot.resident)n++
    return n
  }
  schedule(){
    const {time}=this,flee=this.closed==='reactor'
    if(time>=this.nextArrival)this.arrive()
    if(time<this.nextPush||this.closed&&!flee)return
    if(this.taken()<PARKED-1-this.barred()&&!flee){this.nextPush=time+NEXT_TRY;return}
    this.nextPush=time+(this.depart(flee)?flee?HURRY:this.range(...PUSHES):NEXT_TRY)
  }

  // ---- one step ----
  move(dt){
    const {viewer}=this.arena
    this.time+=dt
    if(this.time>=this.nextLook){
      this.nextLook=this.time+PACE
      this.schedule()
    }
    for(let i=this.planes.length-1;i>=0;i--){
      const plane=this.planes[i]
      if(!MOVING.has(plane.state))continue
      plane.was.p.copy(plane.p)
      plane.was.q.copy(plane.q)
      plane.clock+=dt
      const rolls=!AIR.has(plane.state)&&plane.state!=='pushback'
      if(rolls&&this.time>=plane.asked){
        plane.asked=this.time+ASKS
        clearance(this,plane)
      }
      advance(plane,rolls?plane.stop:Infinity,dt)
      plane.worn+=dt
      // Far away its wheels and flaps are looked after now and then.
      const d=viewer?plane.p.distanceToSquared(viewer):Infinity
      if(plane.worn>(d<CLOSE*CLOSE?0:d<SEEN*SEEN?.1:.3)){dress(plane,plane.worn);plane.worn=0}
      this.turn(plane)
      if(plane.gone)continue
      release(this,plane)
    }
  }
  say(kind,plane,size,p=plane.p){
    this.arena.emit(kind,p.clone(),size,vec(-Math.sin(plane.path?.yaw?.at(-1)??0),0,0),plane)
  }
  enter(plane,state){plane.state=state;plane.since=0;plane.asked=-Infinity}
  // From one phase to the next.
  turn(plane){
    const {state,path}=plane
    if(state==='approach'||state==='around'){
      if(state==='around'&&!plane.climbing&&path.touch-plane.s<3000)this.enter(plane,'approach')
      if(plane.s>=path.touch){
        plane.h=plane.vy=0
        plane.down=this.time
        this.enter(plane,'landed')
        this.say('touchdown',plane,TYPES[plane.type].span*.05)
      }else if(!readyToLand(this,plane))plane.tries<2&&!this.closed?goRound(this,plane):leave(this,plane)
    }else if(state==='landed'){if(plane.s>path.vacate)this.enter(plane,'taxi')}
    else if(state==='taxi'){
      if(plane.aborted){if(plane.s>path.join&&plane.p.x<Math.min(path.exit,ALLEYS.P3.out)-60)this.again(plane)}
      else if(path.long-plane.s<.06)this.park(plane,this.stands.get(plane.stand.id))
    }
    else if(state==='pushback'){if(path.push-plane.pushed<.02)this.enter(plane,'starting')}
    else if(state==='starting'){
      if(plane.since<(plane.rush?5:11))return
      this.enter(plane,'taxiout')
      const spot=this.stands.get(plane.stand.id)
      if(spot.plane===plane)Object.assign(spot,{plane:null,state:'free',since:this.time})
    }else if(state==='taxiout'){if(plane.s>=path.line)this.enter(plane,'lineup')}
    else if(state==='lineup'){
      if(!mayStart(this,plane))return
      this.enter(plane,'takeoff')
      this.say('takeoff',plane,TYPES[plane.type].span*.05)
    }else if((state==='climb'||state==='leaving')&&plane.s>=path.long-2)this.vanish(plane)
  }
  vanish(plane){
    plane.gone=true
    this.planes.splice(this.planes.indexOf(plane),1)
    this.damage.release(plane)
    if(plane.hp>=strength(TYPES[plane.type]))this.spare.push(plane)
  }
  step(dt){
    this.move(dt)
    this.watch.step()
    // Whoever rolls into a wreck or a hole breaks as well.
    for(let i=this.planes.length-1;i>=0;i--){
      const plane=this.planes[i],{state}=plane
      if((state==='landed'||state==='takeoff'||state==='halt')&&plane.v>9&&plane.h<=0&&this.watch.things.length&&this.watch.meets(plane))this.damage.crash(plane,plane.p,null)
    }
    this.damage.step(dt)
  }
  event(kind,p,size,dir,obj){this.damage.event(kind,p,size,dir,obj);this.watch.event(kind,p,size)}
  draw(scene,view,castShadows){
    drawTraffic(this,scene,view,castShadows)
    this.damage.escape.draw(scene)
  }

  // ---- for the others ----
  near(p,r){return this.planes.filter(o=>(o.p.x-p.x)**2+(o.p.z-p.z)**2<r*r)}
  divert(reason='closed'){this.watch.close(reason)}
  reopen(){this.watch.open()}
  dispose(){
    this.planes.length=this.spare.length=0
    this.stands.clear()
    this.arena=this.player=null
  }
}
export const strength=t=>Math.round(40+14*Math.sqrt(t.mass))

export function createAirTraffic(arena,player){
  // Without the runways there is nowhere to land.
  if(!arena.city?.areas?.some(a=>a.id==='airfield'))return null
  return new AirTraffic(arena,player)
}
