import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createBridge} from '../src/game/bridge-model.js'
import {roads} from '../src/game/harbor.js'
import {traffic,TrafficGrid,drive} from '../src/game/traffic.js'
import {SirenLane} from '../src/game/siren-lane.js'
import {inTunnel} from '../src/game/quay-traffic.js'

const dt=1/60,HALF=1.35,LONG=3.8,GATE=590
const guide={setNextKinematicTranslation(){},setNextKinematicRotation(){}}

// Three heavy vehicles drive in from the far end, one behind the other,
// through the ordinary traffic of a ferry road.
function convoy(k,seconds,{first,every}){
  const bridge=createBridge(k,roads[k]),sign=k===1?-1:1,z=bridge.origin.z
  const cars=traffic({expanded:true,bridges:[bridge]}).filter(c=>c.quay)
  for(const c of cars)c.body=guide
  const grid=new TrafficGrid(),sirens=new SirenLane()
  grid.alarm={sirens,zones:[],room:()=>Infinity}
  const units=[0,1,2].map(i=>({hp:100,speed:20,start:first+i*every,
    route:{travel:0,lead:1e6,half:LONG,width:HALF,length:900,waiting:0,
      legs:[{from:0,length:900,x:sign*GATE,z,fx:-sign,fz:0,nx:0,nz:0,radius:0,slip:0}]}}))
  const boxes=units.map(u=>({p:{x:0,y:1.6,z},rx:LONG,rz:HALF,top:3,bottom:0,unit:u}))
  const seen={crashed:0,through:0,hit:0,passed:0}
  for(let i=0;i<seconds/dt;i++){
    const time=i*dt,live=units.filter(u=>time>u.start&&u.route.travel<860)
    for(const u of live)u.route.travel+=u.speed*dt
    for(const b of boxes)b.p.x=sign*(GATE-b.unit.route.travel)
    grid.update([],null,[],[],cars)
    sirens.update(live,grid)
    const hazards=boxes.filter(b=>live.includes(b.unit))
    // Whoever gives way into the tunnel is gone, see newcomers.js.
    for(const c of cars)if(c.quay?.outward&&inTunnel(c))c.active=true
    for(const c of cars)if(!c.active&&drive(c,dt,time,hazards,grid)){
      seen.crashed++
      c.active=true
    }
    if(i%6)continue
    const going=cars.filter(c=>!c.active&&!c.turn)
    for(const c of going){
      if(boxes.some(b=>Math.abs(b.p.x-c.p.x)<LONG+c.s.z*.5&&Math.abs(z-c.p.z)<HALF+c.s.x*.5))seen.hit++
      for(const o of going)if(o!==c&&Math.abs(o.p.x-c.p.x)<(o.s.z+c.s.z)*.5-.1&&Math.abs(o.p.z-c.p.z)<(o.s.x+c.s.x)*.5-.12)seen.through++
    }
  }
  seen.passed=units.filter(u=>u.route.travel>=860).length
  seen.pace=cars.reduce((n,c)=>n+c.velocity,0)/cars.length
  return seen
}

// Where the lanes merge before the turn, the car beside a driver used to hide
// the one right ahead of him. These are moments at which that went wrong.
for(const [k,first,every] of [[1,8,2.4],[1,14,3],[3,8,3],[3,12,2.4]])
  test(`a convoy crosses ferry road ${k} after ${first} s and nobody drives into the car ahead`,()=>{
    const {pace,...seen}=convoy(k,first+2*every+44,{first,every})
    assert.deepEqual(seen,{crashed:0,through:0,hit:0,passed:3})
    assert.ok(pace>5,`the queue dissolves again: ${pace}`)
  })
