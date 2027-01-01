import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PIERS,STANDS} from '../src/game/airfield-plan.js'
import {fits} from '../src/game/airtraffic-plan.js'
import {TYPES} from '../src/game/airliner-types.js'
import {Bridge} from '../src/game/ramp-bridge.js'
import {RAMP} from '../src/game/ramp-boxes.js'
import {bendAt,layWay,onWay} from '../src/game/ramp-path.js'
import {FLOOR,figures,jobsAt,toStand,toWorld,trainWay} from '../src/game/ramp-plan.js'

const atPier=STANDS.filter(s=>PIERS.some(p=>p.id===s.pier))
const docks=(stand,type)=>{
  const bridge=new Bridge(stand),door=toWorld(stand,-TYPES[type].r,figures(type).doors[0])
  bridge.serve(type)
  for(let i=0;i<60*40&&bridge.reach<1;i++)bridge.step(1/60)
  return {bridge,door}
}

test('the bridge comes to the door of every airliner that fits a stand',()=>{
  let seen=0
  for(const stand of atPier)for(const type of ['regional','narrow','wide']){
    if(!fits(type,stand))continue
    const {bridge,door}=docks(stand,type)
    assert.equal(bridge.reach,1)
    const off=Math.hypot(bridge.tip.x-door.x,bridge.tip.z-door.z)
    assert.ok(off<.3,`${stand.id} ${type}: ${off.toFixed(2)} m from the door`)
    assert.ok(Math.abs(bridge.tip.y-FLOOR-TYPES[type].sill)<.02,`${stand.id} ${type}: floor and sill`)
    seen++
  }
  assert.ok(seen>=18)
})

test('its two tunnels overlap all the way, and it stays out of the wall and away from the hull',()=>{
  for(const stand of atPier)for(const type of ['narrow','wide']){
    if(!fits(type,stand))continue
    const bridge=new Bridge(stand),pier=PIERS.find(p=>p.id===stand.pier),{r}=figures(type)
    bridge.serve(type)
    for(let i=0;i<60*40&&bridge.reach<1;i++){
      bridge.step(1/60)
      assert.ok(2*bridge.tube>bridge.long-2.3,`${stand.id} ${type}: a gap between the tunnels`)
      assert.ok(bridge.tube<bridge.long-1.5,`${stand.id} ${type}: the tunnel sticks out of the cab`)
      const {x,z}=bridge.tip,hull=toStand(stand,x,z)
      assert.ok(Math.abs(x-pier.x)>pier.half+1.5)
      assert.ok(hull.x<=-r+.01,`${stand.id} ${type}: through the hull`)
    }
  }
})

test('everybody reaches the plane on a way that touches neither the pier nor the wheels',()=>{
  for(const stand of STANDS)for(const type of Object.keys(TYPES)){
    if(!fits(type,stand))continue
    const t=TYPES[type],pier=PIERS.find(p=>p.id===stand.pier)
    for(const job of jobsAt(type,stand)){
      if(job.still)continue
      const way=layWay(job.way),half=RAMP[job.kind].size[2]*.5,wide=RAMP[job.kind].size[0]*.5,at={}
      for(let s=0;s<=way.long;s+=.5){
        onWay(way,s,at)
        for(const [x,z] of t.gear.main)for(const side of [-1,1])assert.ok(Math.hypot(at.x-side*x,at.z-z)>half*.5,`${job.kind} at the wheels of ${type}`)
        if(!pier)continue
        const p=toWorld(stand,at.x,at.z)
        assert.ok(Math.abs(p.x-pier.x)-pier.half>wide,`${job.kind} in the wall at ${stand.id}`)
      }
      // The nose ends beside the hull, not in it.
      const [x]=job.spot
      assert.ok(Math.abs(x)-half>t.r-.35||job.hose||job.kind==='beltloader',`${job.kind} in the hull of ${type}`)
    }
  }
})

test('the baggage train follows one closed loop round the tail road, never tighter than it can',()=>{
  for(const stand of atPier)for(const type of ['narrow','wide']){
    if(!fits(type,stand))continue
    const plan=trainWay(stand,type),way=layWay(plan.points,4.5),pier=PIERS.find(p=>p.id===stand.pier)
    const a=onWay(way,0,{}),b=onWay(way,way.long,{})
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.01,stand.id+' is not closed')
    for(let s=0;s<way.long;s++){
      const p=onWay(way,s,{})
      assert.ok(Math.abs(bendAt(way,s))<1/2.2,`${stand.id}: too tight at ${s} m`)
      assert.ok(Math.abs(p.x-pier.x)>pier.half+.9||p.z<pier.z0+.5,`${stand.id}: in the pier at ${s} m`)
    }
  }
})
