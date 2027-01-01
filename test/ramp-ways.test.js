import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {STANDS} from '../src/game/airfield-plan.js'
import {jobsAt,trainWay,world} from '../src/game/ramp-plan.js'
import {layWay,onWay} from '../src/game/ramp-path.js'
import {ways} from '../src/game/ramp-errands.js'
import {routeTo} from '../src/game/ramp-fire.js'
import {FREIGHTERS} from '../src/game/areas/cargo-apron.js'
import {vec} from '../src/game/common.js'

await Physics.ready()

test('no way on the apron leads through a wall, a mast or anything else that is solid',()=>{
  const arena=new Arena('free',()=>{},false,{areas:['airfield','airport','concourse','cargo']}),a={x:0,z:0},b={x:0,z:0},dir=vec(),from=vec(),found=[]
  // Three rays side by side from sample to sample, at the height of a bumper and of a roof.
  const check=(name,way,wide)=>{
    for(let s=0;s<way.long;s+=3){
      onWay(way,s,a)
      onWay(way,Math.min(way.long,s+3),b)
      const d=dir.set(b.x-a.x,0,b.z-a.z).length()
      if(d<.1)continue
      dir.multiplyScalar(1/d)
      for(const side of [-wide,0,wide])for(const y of [.8,1.7]){
        const hit=arena.physics.ray(from.set(a.x+dir.z*side,y,a.z-dir.x*side),dir,d)
        // A luggage cart or a small sign is pushed aside by a tender of thirty tonnes.
        if(hit&&!(hit.obj?.mass<.3)){found.push(`${name}: ${hit.obj?.name??hit.obj?.kind} at ${hit.p.x.toFixed(0)},${hit.p.z.toFixed(0)}`);return}
      }
    }
  }
  for(const [name,way] of Object.entries(ways()))check(name,way,1.4)
  // A parked freighter with its own loader and containers has the third freight stand for itself.
  for(const stand of STANDS)if(!FREIGHTERS.some(a=>a.stand===stand.id)){
    const train=trainWay(stand,stand.size)
    if(train)check('train '+stand.id,layWay(train.points,4.5),.8)
    // Freighters stand at the freight stands, and nobody brings meals there.
    for(const job of jobsAt(stand.cargo&&stand.size==='wide'?'freighter':stand.size,stand))if(job.way)check(`${job.kind} ${stand.id}`,layWay(world(stand,job.way)),1.2)
  }
  const station=[[-103.2,611],[-89.6,611]]
  for(const [x,z] of [[380,1064],[-700,1344],[424,800],[610,770],[800,800],[924,772],[-500,760],[256,644],[450,896],
    // Freight: the tanks, the lane, the wash, the stand where engines are tested.
    [-582,889],[-542,889],[-500,826],[-750,815],[-852,876]])for(const slot of [-1,0,1])for(const [hx,hz] of station)
    check(`tender to ${x},${z}`,layWay(routeTo({x:hx,z:hz},{x,z},30,slot),17),1.5)
  arena.dispose()
  assert.deepEqual(found,[])
})
