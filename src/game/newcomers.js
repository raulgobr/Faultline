import {EDGE,seeded} from './common.js'
import {end as DECK_END} from './harbor.js'
import {laneOffset} from './road-course.js'
import {GATE,enter,inLoop,inTunnel,sendAshore} from './quay-traffic.js'
import {streetCar} from './traffic.js'
import {inView} from './spawn-sight.js'

// A car that is wrecked, sunk or left behind by its driver is replaced by one
// from outside the city. The next car that comes over a harbour road drives on
// into the streets, and in the tunnel at the far end of that road a new one sets
// off to take its place. With both of these roads cut nobody comes, and the
// city lives with the cars it has.
//
// Seconds between two looks at the traffic, between two cars at one gate, and
// between two that leave the same road. Some always stay on it. When many are
// missing they also stop at a red light on the way.
const BEAT=.6,HEADWAY=3.6,PAUSE=3,FEW=20,MANY=12
// An emergency vehicle in the tunnel goes first.
const CLEAR=46
// So many more vehicles than at the beginning may stand in the city. After
// that an old wreck goes first, as long as it is far away and out of sight.
const EXTRA=110,FORGOTTEN=170
// Whoever has stood in front of a cut road for this long gives up.
const PATIENCE=25

const working=car=>!!car.speed&&!car.active&&!car.abandoned&&!!car.body
const away=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)

function begin({cars,bridges}){
  const flow={next:0,serial:cars.length,streets:0,most:cars.length+EXTRA,random:seeded(40391),gates:[]}
  for(const car of cars){
    flow.serial=Math.max(flow.serial,(car.serial??0)+1)
    if(car.speed&&!car.quay)flow.streets++
  }
  for(const bridge of bridges){
    const loop=cars.find(c=>c.quay?.bridge===bridge)?.quay
    if(loop)flow.gates.push({bridge,loop,nextCar:0,nextAshore:0,revision:0,whole:true})
  }
  return flow
}

// Can the lane into the city still be driven on from one end to the other?
const spot={x:0,z:0}
function passable(gate){
  const {bridge,loop}=gate
  if(!bridge.roadOpen||bridge.moving.size)return false
  if(gate.revision===bridge.revision)return gate.whole
  gate.revision=bridge.revision
  gate.whole=true
  for(let d=EDGE+1;d<DECK_END;d+=3){
    spot.x=loop.sign*d
    spot.z=loop.z-loop.sign*laneOffset
    if(bridge.surfaceAt(spot,1.05)===null){gate.whole=false;break}
  }
  return gate.whole
}
function ready(arena,{loop}){
  const at={x:loop.sign*GATE,z:loop.z}
  return !arena.response?.units.some(u=>!u.aboard&&away(u.p,at)<CLEAR)
}

function occupied(loop){
  let n=0
  for(const car of loop.cars)if(car.quay===loop&&inLoop(car))n++
  return n
}

// Wrecks stay where they are. Only when there are very many of them does the
// one go that nobody has seen for a long time.
function forget(arena,eye){
  const {cars}=arena
  let best=null,far=FORGOTTEN
  for(const car of cars){
    if(!car.active||!car.resting||car===arena.held||car.fuse!=null)continue
    const d=eye?away(car.p,eye):Infinity
    if(d>far&&!inView(arena,car.p,car.p.y+.6,car)){far=d;best=car}
  }
  if(best)arena.remove(best)
  return !!best
}

function admit(arena,flow,gate,seat){
  const {loop}=gate,serial=flow.serial++
  const car=streetCar(serial,8.7+flow.random()*2.45,flow.random)
  enter(car,loop,seat)
  arena.cars.push(car)
  arena.objects.push(car)
  arena.physics.attach(car,true)
  arena.physics.guides?.adopt(car)
  gate.nextCar=arena.time+HEADWAY
}

// Who is on the straight way between the tunnel and the first street? Whoever
// drives out is gone in the tunnel, and in front of a gap or a wreck there is
// nothing to wait for.
function sendBack(arena,cars,eye,out){
  if(cars)for(let i=cars.length-1;i>=0;i--){
    const car=cars[i],lost=car.active||!car.body
    let gone=out&&inTunnel(car)
    if(!lost&&!gone){
      if(car.velocity>.2||!(car.triedAt<=arena.time))car.triedAt=arena.time
      gone=arena.time-car.triedAt>PATIENCE&&(!eye||away(eye,car.p)>90&&!inView(arena,car.p,car.p.y,car))
      if(!gone)continue
    }
    cars.splice(i,1)
    if(!lost)arena.remove(car)
  }
}

export function replaceLost(arena){
  const {trafficGrid:grid,cars,bridges,time}=arena
  const share=arena.rules?.traffic??1 // a switch of the sandbox, see rules-town.js
  if(!grid||!bridges?.length||!share&&grid.inflow||arena.flood?.active)return
  const flow=grid.inflow??=begin(arena)
  if(time<flow.next||!flow.gates.length)return
  flow.next=time+BEAT
  const viewer=arena.response?.player??grid.player,eye=viewer&&!viewer.vanished?viewer.eye:null
  let missing=Math.round(flow.streets*share)
  for(const car of cars)if(working(car)&&(!car.quay||car.quay.loop&&car.quayIndex<0))missing--
  for(const gate of flow.gates){
    const {loop}=gate
    sendBack(arena,loop.straight?.cars,eye,false)
    sendBack(arena,loop.outward?.cars,eye,true)
    if(!passable(gate))continue
    if(missing>0&&time>=gate.nextAshore&&occupied(loop)>FEW&&sendAshore(loop,time,grid,missing>MANY)){
      gate.nextAshore=time+PAUSE
      missing--
    }
    if(time<gate.nextCar)continue
    const seat=loop.cars.findIndex((c,i)=>(c.quay!==loop||!inLoop(c))&&!loop.straight?.cars.some(a=>a.quayIndex===i))
    if(seat<0||!ready(arena,gate)||cars.length>=flow.most&&!forget(arena,eye))continue
    admit(arena,flow,gate,seat)
  }
}
