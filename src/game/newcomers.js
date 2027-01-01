import {EDGE,PITCH,UP,seeded} from './common.js'
import {end as DECK_END} from './harbor.js'
import {laneCentre,laneOffset,yawOf} from './road-course.js'
import {leadsTo,shoreOf,tunnels} from './traffic-balance.js'
import {neighbour} from './district-traffic.js'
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
//
// Where the streets go on behind a bridge there is no such road. A new car then
// drives in through the tunnel that has the emptiest shore in front of it.
// To the airport, the new town and the villages no tunnel leads straight. There
// somebody else takes the car out of his garage, see homecomer().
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

function begin({cars,bridges,trafficGrid:grid}){
  const flow={next:0,nextHome:0,serial:cars.length,streets:0,most:cars.length+EXTRA,random:seeded(40391),gates:[],tunnels:[]}
  for(const car of cars){
    flow.serial=Math.max(flow.serial,(car.serial??0)+1)
    if(car.speed&&!car.quay)flow.streets++
  }
  const {net,balance}=grid
  if(net){
    const {waiting}=grid.around
    balance.begin(cars,working,waiting)
    flow.tunnels=tunnels(net)
    flow.most+=waiting.length
    for(const {serial} of waiting)flow.serial=Math.max(flow.serial,serial+1)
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
  join(arena,car)
  gate.nextCar=arena.time+HEADWAY
}
export function join(arena,car){
  arena.cars.push(car)
  // One may have left in this very step, then the number is the same.
  arena.trafficGrid.count=-1
  arena.objects.push(car)
  arena.physics.attach(car,true)
  arena.physics.guides?.adopt(car)
}

// Metres from the mouth of the tunnel to a car that sets off, and to the one
// that left before it.
const DEEP=4,BEHIND=17
const freight={0:'suv',1:'lorry',3:'van'}
function comeIn(arena,flow){
  const {time,trafficGrid:{balance,bridges}}=arena
  const waits=shore=>flow.tunnels.find(g=>time>=g.nextCar&&leadsTo(g,shore,bridges)),errand=balance.emptiest(waits)
  if(errand<0)return
  const gate=waits(errand)
  const {axis,line,sign,street,at}=gate,{last}=gate
  const mouth={x:axis?at:line*PITCH,z:axis?line*PITCH:at}
  if(last&&!last.active&&last.body&&away(last.p,mouth)<BEHIND||arena.response?.units.some(u=>!u.aboard&&away(u.p,mouth)<CLEAR))return
  const serial=flow.serial++,car=streetCar(serial,8.7+flow.random()*2.45,flow.random,serial%4?undefined:freight[gate.k])
  Object.assign(car,{axis,sign,street,errand:shoreOf(axis?at+sign*20:mouth.x,axis?mouth.z:at+sign*20)===errand?-1:errand})
  car.q.setFromAxisAngle(UP,yawOf(car))
  car.p.set(axis?at-sign*DEEP:laneCentre(car),car.s.y*.5+.035,axis?laneCentre(car):at-sign*DEEP)
  // Dense traffic is a switch of the sandbox, see rules-town.js.
  car.extra=(arena.rules?.traffic??1)>1
  join(arena,car)
  balance.now[errand]++
  gate.last=car
  gate.nextCar=time+HEADWAY
}

// On a shore that no tunnel serves a neighbour sets off instead, a little later. He
// waits in the list of traffic-around.js, which lets nobody appear before the eyes
// of the player. True where such a shore has lost more than those with a tunnel.
const FIRST_FAR=6,LATER=6
const isFar=shore=>shore>=FIRST_FAR
function homecomer(arena,flow){
  const {time,trafficGrid:{net,balance,around}}=arena,far=balance.emptiest(isFar),near=balance.emptiest(shore=>!isFar(shore))
  if(far<0||near>=0&&balance.fullness(near)<=balance.fullness(far))return false
  if(time<flow.nextHome)return true
  const plan=neighbour(net,far,flow.serial,flow.random)
  if(!plan)return false
  flow.serial++
  flow.nextHome=time+HEADWAY
  around.waiting.push({...plan,from:time+LATER})
  return true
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
  if(time<flow.next||!flow.gates.length&&!flow.tunnels?.length&&!grid.balance)return
  flow.next=time+BEAT
  const viewer=arena.response?.player??grid.player,eye=viewer&&!viewer.vanished?viewer.eye:null
  // Whoever has lost a car in a flood is on the list already, see flood-tow.js.
  const full=cars.length+(grid.around?.waiting.length??0)-(arena.flood?.lost??0)>=flow.most
  const {balance}=grid
  if(balance){
    balance.count(cars,working,grid.around.waiting)
    if(balance.sum()<Math.floor(balance.total*share)&&(!full||forget(arena,eye))&&!homecomer(arena,flow))comeIn(arena,flow)
  }
  let missing=flow.tunnels?.length?0:Math.round(flow.streets*share)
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
    if(seat<0||!ready(arena,gate)||full&&!forget(arena,eye))continue
    admit(arena,flow,gate,seat)
  }
}
