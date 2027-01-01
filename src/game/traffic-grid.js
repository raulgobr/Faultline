import {PITCH,vec} from './common.js'
import {laneOffset,laneIndex,roadCutouts,axleLost,roadBounds} from './road-course.js'
import {civilNet,crossings,junctionAt,junctionsTotal,lineOf,streetAt,streetsTotal} from './street-net.js'
import {Balance} from './traffic-balance.js'
import {Surroundings} from './traffic-around.js'
import {hasSignals} from './areas/ground.js'

export const clearance=.18
// A siren comes past closer than that, see TIGHT in dispatch.js. It is no obstacle
// for the driver beside it.
const ALONGSIDE=.05
// A driver who comes to a stop up to this far beyond the stop line still
// waits there. Cross traffic passes ahead of the bumper without touching it.
export const overrun=6.2
// Include both lane centres and the widest truck, plus a small rounding margin.
const laneReach=laneOffset+1.2+clearance+.02
// A hazard further along the street than this cannot affect a driver yet.
const hazardSight=70
// What lies still and the ruins are entered anew every so many ticks. In
// between they stay on the streets, and only what moves is entered.
const STILL=4
const moved=[]

function insert(lane,n,car){
  const along=car.along=(car.axis?car.p.x:car.p.z)*car.sign
  while(n>0&&lane[n-1].along>along){
    const other=lane[n]=lane[n-1]
    other.slot=n--
  }
  lane[n]=car
  car.slot=n
  car.peers=lane
}

// Straights have fixed centres, so each driver only considers obstacles on
// its own road. Index a wide wreck in every street its rotated bounds touch.
// Every lane is kept in travelling order, so a driver looks at the cars
// directly ahead instead of the whole street.
export class TrafficGrid {
  // `city` tells which streets there are, see civilNet(). Without it only those
  // of the island and of Northbank count.
  constructor(release,city=null){
    this.release=release
    this.net=this.bridges=this.decks=this.unlit=this.balance=this.around=null
    // The streets inside of fallen districts, shut(axis,line,n), see district-exodus.js.
    this.shut=null
    this.shunned=false
    if(city?.areas?.length)this.cover(city)
    this.tick=0
    this.cars=this.alarm=null
    this.count=0
    this.streets=Array.from({length:streetsTotal},()=>[])
    this.fixedCount=new Uint16Array(streetsTotal)
    // The same with everything that lies still, and since which tick.
    this.stillCount=new Uint16Array(streetsTotal)
    this.stillSince=-Infinity
    this.lanes=Array.from({length:streetsTotal*2},()=>[])
    this.inBox=new Uint8Array(junctionsTotal)
    this.claims=new Array(junctionsTotal).fill(null)
    // The stretch of each street with anything loose or dug up on it.
    this.first=new Float64Array(streetsTotal)
    this.last=new Float64Array(streetsTotal)
    this.fixedFirst=new Float64Array(streetsTotal).fill(Infinity)
    this.fixedLast=new Float64Array(streetsTotal).fill(-Infinity)
    this.stillFirst=new Float64Array(streetsTotal)
    this.stillLast=new Float64Array(streetsTotal)
  }
  // In a city with districts all four bridges are open to everybody.
  cover(city){
    this.net=civilNet(city)
    this.balance=new Balance()
    this.around=new Surroundings(city.drivers)
    this.bridges=crossings.map(({k})=>city.bridges.find(b=>b.k===k)??null)
    this.decks=new Array(streetsTotal).fill(null)
    for(const {k,axis,line,dir} of crossings)(this.decks[streetAt(axis,line)]??=[null,null])[Number(dir>0)]=this.bridges[k]
    // The corners of a suburb where nobody has put up lights.
    this.unlit=new Uint8Array(junctionsTotal)
    for(const area of city.areas)for(const [axis,line,from,to] of area.streets)for(let n=from;n<=to;n++){
      const i=axis?n:line,j=axis?line:n,junction=junctionAt(i,j)
      if(junction>=0&&!hasSignals(area,i,j))this.unlit[junction]=1
    }
  }
  // The bridge on this half of the street of a car, if it is open to everybody.
  deckOf(car){
    return this.decks?.[car.street]?.[Number((car.axis?car.p.x:car.p.z)>0)]??null
  }
  update(active,held,units,ruins,cars,hitBins,craters) {
    const cuts=roadCutouts(craters)
    const changed=this.cutouts!==cuts
    // Whoever calls this without counting ticks gets everything every time.
    const anew=changed||this.tick<=this.stillSince||this.tick-this.stillSince>=STILL
    this.first.set(anew?this.fixedFirst:this.stillFirst)
    this.last.set(anew?this.fixedLast:this.stillLast)
    for(let i=0;i<streetsTotal;i++)this.streets[i].length=changed?0:anew?this.fixedCount[i]:this.stillCount[i]
    if(changed){
      this.first.fill(Infinity)
      this.last.fill(-Infinity)
      for(const cut of cuts)this.push(cut)
      for(let i=0;i<streetsTotal;i++)this.fixedCount[i]=this.streets[i].length
      this.fixedFirst.set(this.first)
      this.fixedLast.set(this.last)
    }
    this.hitBins=hitBins
    this.cutouts=cuts
    this.craters=craters
    if(cars){
      if(changed&&cuts.length)this.reroute(cars,craters)
      this.flow(cars)
    }
    if(anew)this.settle(active,held,units,ruins)
    this.enter(active,held)
    if(units)this.enter(units,held)
  }
  // Everything that lies still, which stays on the streets for some ticks.
  settle(active,held,units,ruins){
    this.stillSince=this.tick
    this.enter(active,held,true)
    if(units)this.enter(units,held,true)
    // The base footprint stays fixed while rubble settles higher. Include
    // it in the same lane and stopping distance queries as other wrecks.
    if(ruins)for(const pile of ruins){
      if(pile.elevated)continue
      const {p,s}=pile
      this.push(pile.roadFootprint??={p,rx:s.x*.5,rz:s.z*.5,bottom:p.y})
    }
    for(let i=0;i<streetsTotal;i++)this.stillCount[i]=this.streets[i].length
    this.stillFirst.set(this.first)
    this.stillLast.set(this.last)
  }
  // Loose objects go onto the streets they touch: either those that lie still,
  // or all that are not there yet.
  enter(bodies,held,still=false){
    const since=this.stillSince
    for(const a of bodies){
      if(still?!a.resting:a.resting&&a.enteredAt===since)continue
      if(blocks(a,held)){
        const footprint=footprintOf(a)
        if(footprint)this.push(footprint)
      }
      // Whatever has moved since may be on another street by now.
      if(still)a.enteredAt=since
      else if(a.enteredAt===since)a.enteredAt=-Infinity
    }
  }
  reroute(cars,craters){
    for(const car of cars){
      if(car.active)continue
      // Check parked cars too. They never enter drive(), and a crater
      // can take out one axle while the body center remains supported.
      if(this.release&&car.body&&axleLost(craters,car)){
        this.release(car)
        continue
      }
      // A new detour is safe only while there is still room to stop
      // before the junction. Leave passing and committed traffic alone.
      const along=car.axis?car.p.x:car.p.z
      if(!car.turn?.committed&&car.planned!=null&&car.planned-along*car.sign>11.35+car.s.z*.5){
        car.turn=null
        car.planned=null
      }
    }
  }
  gather(cars){
    this.cars=cars
    this.count=cars.length
    for(const lane of this.lanes)lane.length=0
    for(const car of cars){
      if(car.active||!car.speed||car.quay)continue
      const lane=this.lanes[laneIndex(car.street,car.sign)]
      insert(lane,lane.length,car)
    }
  }
  // Refresh the travelling order in place and mark the occupied junctions.
  flow(cars){
    if(this.cars!==cars||this.count!==cars.length)this.gather(cars)
    this.claims.fill(null)
    this.inBox.fill(0)
    for(let l=0;l<this.lanes.length;l++){
      const lane=this.lanes[l],size=lane.length
      let n=0
      for(let i=0;i<size;i++){
        const car=lane[i]
        if(car.active||!car.speed)continue
        if(laneIndex(car.street,car.sign)!==l){moved.push(car);continue}
        insert(lane,n++,car)
        this.occupy(car)
      }
      if(n<size)lane.length=n
    }
    for(const car of moved){
      const lane=this.lanes[laneIndex(car.street,car.sign)]
      insert(lane,lane.length,car)
      this.occupy(car)
    }
    moved.length=0
  }
  // A tanker or a stopped queue may still occupy the junction after the
  // signal changes. Cross traffic waits for the tail.
  occupy(car){
    if(car.turn?.committed){
      this.claims[car.turn.junction]=car
      return
    }
    const n=Math.round(car.along/PITCH),d=car.along-n*PITCH,half=car.s.z*.5
    // An abandoned car only counts if it stands on the lanes of the other
    // street. Everybody else is on the way across.
    if(car.abandoned?Math.abs(d)>3.1+half:d<=(car.velocity<.5?overrun:0)-11.08-half||d>=4+half)return
    const junction=this.junction(car,n)
    if(junction>=0)this.inBox[junction]|=1<<car.axis
  }
  // Index of the junction at the n-th lattice point along the street of a car,
  // or -1 where no other street crosses, as on a bridge.
  junction(car,n){
    const line=lineOf(car.street)
    return car.axis?junctionAt(n*car.sign,line):junctionAt(line,n*car.sign)
  }
  // Drivers out of sight of anything loose have nothing to check for.
  quiet(car){
    const s=car.street,at=car.axis?car.p.x:car.p.z
    if(at>this.first[s]-hazardSight&&at<this.last[s]+hazardSight)return false
    const turn=car.turn
    return !turn||this.first[turn.street]>this.last[turn.street]
  }
  mark(street,hazard,from,to){
    this.streets[street].push(hazard)
    if(from<this.first[street])this.first[street]=from
    if(to>this.last[street])this.last[street]=to
  }
  push(hazard) {
    const {p,rx,rz}=hazard
    // drive() still checks the exact width and height of each car. On a bridge
    // the outer lanes swing out.
    const reach=at=>Math.abs(at)>230&&Math.abs(at)<472?6.6:laneReach
    const across=reach(p.z),along=reach(p.x)
    for(let i=Math.ceil((p.x-rx-across)/PITCH),last=Math.floor((p.x+rx+across)/PITCH);i<=last;i++){
      const street=streetAt(0,i)
      if(street>=0)this.mark(street,hazard,p.z-rz,p.z+rz)
    }
    for(let i=Math.ceil((p.z-rz-along)/PITCH),last=Math.floor((p.z+rz+along)/PITCH);i<=last;i++){
      const street=streetAt(1,i)
      if(street>=0)this.mark(street,hazard,p.x-rx,p.x+rx)
    }
  }
}

// Lamp posts, beams and poles block far less road than the box around them.
const pole=vec()
function post(footprint,{s,q}){
  footprint.reach=0
  const long=Math.max(s.x,s.y,s.z),thick=(s.x+s.y+s.z-long-Math.min(s.x,s.y,s.z))*.5
  if(long<2||long<thick*8)return
  pole.set(Number(s.x===long),Number(s.y===long),Number(s.z===long)).applyQuaternion(q)
  const flat=Math.hypot(pole.x,pole.z)
  if(flat<.3)return
  footprint.ux=pole.x/flat
  footprint.uz=pole.z/flat
  footprint.reach=long*.5*flat
  footprint.thick=thick
}

const blocks=(a,held)=>a!==held&&a.body&&a.mass>=.03

// The projected footprint of a body, reused until it starts moving again. None
// for anything high enough for traffic to pass beneath.
function footprintOf(a){
  const footprint=a.footprint??={p:a.p,rx:0,rz:0,bottom:0,visible:false,resting:false,reach:0,ux:0,uz:0,thick:0,gap:clearance}
  if(a.resting&&footprint.resting)return footprint.visible?footprint:null
  footprint.gap=a.route?ALONGSIDE:clearance
  footprint.resting=a.resting
  footprint.visible=false
  const {x,y,z,w}=a.q, s=a.s
  if(a.p.y>3.1+(s.x+s.y+s.z)*.5)return null
  const h=Math.abs(x*y+z*w)*s.x+Math.abs(.5-x*x-z*z)*s.y+Math.abs(y*z-x*w)*s.z
  if(a.p.y-h>3.14 || a.p.y+h<.2)return null
  roadBounds(footprint,s,a.q)
  footprint.bottom=a.p.y-h
  footprint.visible=true
  post(footprint,a)
  return footprint
}

export function roadHazards(active,held,hazards=[]) {
  for(const a of active){
    const footprint=blocks(a,held)?footprintOf(a):null
    if(footprint)hazards.push(footprint)
  }
  return hazards
}
