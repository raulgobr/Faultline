import assert from 'node:assert/strict'
import {test} from 'node:test'
import {AirTraffic} from '../src/game/airtraffic.js'
import {inTheWay,shuts} from '../src/game/airtraffic-ground.js'
import {TYPES} from '../src/game/airliner-types.js'
import {REMOTE,STANDS} from '../src/game/airfield-plan.js'
import {EXITS,arrivalPath,departurePath,paceOf,typesFor} from '../src/game/airtraffic-plan.js'
import {follow,wrap} from '../src/game/airtraffic-path.js'

// The airport by itself, without a city around it: what the tower does in many minutes.
function airport(){
  const events=[],arena={emit:(kind,p,size,dir,plane)=>events.push({kind,plane}),random:Math.random}
  return {t:new AirTraffic(arena,{}),events}
}
const heading=o=>Math.atan2(2*(o.q.y*o.q.w+o.q.x*o.q.z),1-2*(o.q.y*o.q.y+o.q.x*o.q.x))
// Two lines over the ground, along the hull and along the wings, with their half width.
function cross(o){
  const {long,span,r}=TYPES[o.type],a=heading(o),fx=-Math.sin(a),fz=-Math.cos(a),line=(x,z,d,w)=>({x0:o.p.x-x*d,z0:o.p.z-z*d,x1:o.p.x+x*d,z1:o.p.z+z*d,w})
  return [line(fx,fz,long*.5-r,r),line(-fz,fx,span*.5-1,1)]
}
const toLine=(x,z,s)=>{
  const dx=s.x1-s.x0,dz=s.z1-s.z0,u=Math.max(0,Math.min(1,((x-s.x0)*dx+(z-s.z0)*dz)/(dx*dx+dz*dz)))
  return Math.hypot(x-s.x0-dx*u,z-s.z0-dz*u)
}
const side=(a,x,z)=>Math.sign((a.x1-a.x0)*(z-a.z0)-(a.z1-a.z0)*(x-a.x0))
function between(a,b){
  if(side(a,b.x0,b.z0)!==side(a,b.x1,b.z1)&&side(b,a.x0,a.z0)!==side(b,a.x1,a.z1))return 0
  return Math.min(toLine(a.x0,a.z0,b),toLine(a.x1,a.z1,b),toLine(b.x0,b.z0,a),toLine(b.x1,b.z1,a))
}
const gap=(a,b)=>Math.min(...cross(a).flatMap(s=>cross(b).map(u=>between(s,u)-s.w-u.w)))

test('every stand has a way in that ends on it and a way out that begins behind it',()=>{
  for(const stand of STANDS)for(const type of new Set(typesFor(stand))){
    const inward=arrivalPath(type,stand,920),end=follow(inward,inward.long,{}),out=departurePath(type,stand),first=follow(out,0,{})
    assert.ok(Math.hypot(end.x-stand.x,end.z-stand.z)<.01&&Math.abs(wrap(end.yaw-stand.yaw))<.01,`${type} does not reach ${stand.id}`)
    // The tug pushes it back in a straight line, nose towards the stand.
    const {push}=out,x=first.x-Math.sin(first.yaw)*push,z=first.z-Math.cos(first.yaw)*push
    assert.ok(Math.hypot(x-stand.x,z-stand.z)<.01&&Math.abs(wrap(first.yaw-stand.yaw))<.01,`${type} leaves ${stand.id} sideways`)
  }
})

test('the airport is at work when the game begins',()=>{
  const {t}=airport(),moving=t.planes.filter(o=>o.state!=='docked')
  assert.ok(moving.length>=5,`only ${moving.length} are on their way`)
  assert.ok(moving.some(o=>o.state==='approach'||o.state==='landed'),'nobody comes')
  assert.ok(moving.some(o=>o.state==='taxiout'||o.state==='takeoff'||o.state==='climb'),'nobody leaves')
  assert.ok(new Set(t.planes.map(o=>o.type)).size>=5&&new Set(t.planes.map(o=>o.livery)).size>=5,'they all look the same')
})

function apart(t){
  const ground=t.planes.filter(o=>o.h<20)
  for(let a=0;a<ground.length;a++)for(let b=a+1;b<ground.length;b++){
    if(Math.hypot(ground[a].p.x-ground[b].p.x,ground[a].p.z-ground[b].p.z)>90)continue
    const d=gap(ground[a],ground[b])
    assert.ok(d>.4,`${ground[a].type} ${ground[a].state} and ${ground[b].type} ${ground[b].state} at ${t.time.toFixed(0)} s: ${d.toFixed(1)} m`)
  }
  return ground
}

test('fifteen minutes of traffic: nobody touches anybody, no runway is shared, the stands stay full',()=>{
  const {t,events}=airport()
  let low=Infinity,high=0,taken=Infinity
  for(let i=0;i<15*600;i++){
    t.move(.1)
    if(i%5)continue
    const ground=apart(t)
    for(const strip of t.strips){
      const fast=ground.filter(o=>Math.abs(o.p.z-strip.z)<24&&(o.state==='takeoff'||o.state==='landed'))
      assert.ok(fast.length<2,'two at speed on runway '+strip.id)
      for(const o of fast)for(const x of ground)if(x!==o&&Math.abs(x.p.z-strip.z)<24&&!['lineup','taxiout'].includes(x.state))assert.ok(x.p.x<o.p.x,`${x.state} in front of ${o.state}`)
    }
    const n=t.planes.filter(o=>o.state!=='docked').length
    low=Math.min(low,n);high=Math.max(high,n);taken=Math.min(taken,t.taken())
  }
  const count=kind=>events.filter(e=>e.kind===kind).length
  assert.ok(count('touchdown')>=11&&count('takeoff')>=11,`${count('touchdown')} landings, ${count('takeoff')} starts`)
  assert.ok(low>=5&&high<=16,`${low} to ${high} on the move`)
  assert.ok(taken>=12,`only ${taken} stands taken`)
})

test('an arrival goes round when something lies on the runway, and lands on the other one',()=>{
  const {t}=airport()
  let plane=null
  for(let i=0;i<4000&&!plane;i++){t.move(.1);plane=t.planes.find(o=>o.state==='approach'&&o.path.touch-o.s<1500&&o.path.touch-o.s>900)}
  const strip=t.strips.find(s=>s.runway===plane.path.runway)
  strip.blocks.push(100)
  for(let i=0;i<200&&plane.state==='approach';i++)t.move(.1)
  assert.equal(plane.state,'around')
  assert.ok(plane.h>3,'it touched the runway')
  for(let i=0;i<3500&&plane.state!=='landed'&&plane.state!=='leaving';i++)t.move(.1)
  assert.equal(plane.state,'landed')
  assert.ok(Math.abs(plane.p.z-strip.z)>200,'on the blocked runway')
})

test('nobody lands or starts while the airport is closed, and it goes on afterwards',()=>{
  const {t,events}=airport()
  t.watch.close('called')
  t.watch.decide()
  for(let i=0;i<100;i++)t.move(.1)
  events.length=0
  for(let i=0;i<1200;i++)t.move(.1)
  assert.equal(events.filter(e=>e.kind==='touchdown'||e.kind==='takeoff').length,0)
  t.watch.open()
  t.time+=60
  t.watch.decide()
  for(let i=0;i<2400;i++)t.move(.1)
  assert.ok(events.some(e=>e.kind==='touchdown')&&events.some(e=>e.kind==='takeoff'),'it stays closed')
})

test('a run that has only just begun is given up when something lies ahead, and the plane goes round to the line again',()=>{
  const {t}=airport()
  let plane=null
  for(let i=0;i<6000&&!plane;i++){t.move(.1);plane=t.planes.find(o=>o.state==='takeoff'&&o.v>20&&o.v<40)}
  const strip=t.strips.find(s=>s.runway===plane.path.runway),x=plane.p.x
  strip.blocks.push(1000)
  t.watch.swap()
  assert.equal(plane.state,'landed','it goes on')
  t.move(.1)
  assert.ok(Math.abs(plane.p.x-x)<6&&Math.abs(plane.p.z-strip.z)<.5,'it jumps')
  const seen=new Set()
  strip.blocks.length=0
  // There may be four others in front of it at the line.
  for(let i=0;i<9000&&plane.state!=='climb';i++){t.move(.1);seen.add(plane.state);if(i%5===0)apart(t)}
  assert.deepEqual([...seen],['landed','taxi','taxiout','lineup','takeoff','climb'])
})

test('with one runway blocked the other one serves for both, without anybody meeting anybody',()=>{
  for(const n of [0,1]){
    const {t,events}=airport()
    t.strips[n].blocks.push(300)
    for(let i=0;i<10*600;i++){
      t.move(.1)
      if(i%5)continue
      if(i%15===0)t.watch.swap()
      const ground=apart(t),fast=ground.filter(o=>o.state==='takeoff'||o.state==='landed')
      if(i>1500)assert.ok(fast.every(o=>Math.abs(o.p.z-t.strips[1-n].z)<24),'on the blocked runway')
      assert.ok(fast.filter(o=>Math.abs(o.p.z-t.strips[1-n].z)<24).length<2,'two at speed on one runway')
    }
    const count=kind=>events.filter(e=>e.kind===kind).length
    assert.ok(count('touchdown')>=3&&count('takeoff')>=3,`runway ${t.strips[n].id}: ${count('touchdown')} landings, ${count('takeoff')} starts`)
    // Nobody is left waiting for the wrong one once both are free.
    t.strips[n].blocks.length=0
    for(let i=0;i<4*600;i++){t.move(.1);if(i%15===0){t.watch.swap();apart(t)}}
    events.length=0
    for(let i=0;i<6*600;i++){t.move(.1);if(i%15===0){t.watch.swap();apart(t)}}
    assert.ok(count('touchdown')>=3&&count('takeoff')>=4,`after runway ${t.strips[n].id}: ${count('touchdown')} landings, ${count('takeoff')} starts`)
  }
})

test('when the reactor sounds its alarm everybody who can takes off, and nobody comes any more',()=>{
  const {t,events}=airport(),before=t.taken()
  t.divert('meltdown')
  t.watch.decide()
  assert.equal(t.closed,'reactor')
  for(let i=0;i<300;i++)t.move(.1)
  events.length=0
  // The way from the piers to the line alone takes two minutes.
  for(let i=0;i<4200;i++){t.move(.1);if(i%10===0)apart(t)}
  const count=kind=>events.filter(e=>e.kind===kind).length
  assert.ok(count('takeoff')>=6,`${count('takeoff')} starts`)
  assert.ok(count('touchdown')<=1&&t.taken()<before-9,`${count('touchdown')} landings, ${t.taken()} of ${before} stay`)
})

test('the airport opens again once the reactor is under control, and some time after it has blown up',()=>{
  for(const end of ['running','after']){
    const {t}=airport(),reactor=t.arena.reactor={state:'alarm'},wait=seconds=>{for(let i=0;i<seconds*4;i++){t.time+=.25;t.watch.decide()}}
    t.watch.event('reactorAlarm')
    t.divert('reactor')
    wait(5)
    assert.equal(t.closed,'reactor')
    if(end==='after'){reactor.state='blast';wait(3)}
    reactor.state=end
    wait(8)
    assert.equal(t.closed,'reactor','it opens at once')
    wait(75)
    assert.equal(t.closed,null,`it stays closed when the reactor is ${end}`)
  }
})

test('the airspace opens again after the hunt, but never without a tower or once one of its districts has fallen',()=>{
  const {t,events}=airport(),{arena}=t,cab={standing:true},down=new Set(),wait=seconds=>{for(let i=0;i<seconds*4;i++){t.time+=.25;t.watch.decide()}}
  arena.response={level:4}
  arena.districts={of:id=>({down:down.has(id)})}
  arena.city={flightTower:{}}
  arena.structures={list:[{def:arena.city.flightTower,ids:new Map([['cab',cab]])}],wrecks:new Set()}
  wait(1)
  assert.equal(t.closed,'airspace')
  arena.response.level=0
  wait(20)
  assert.equal(t.closed,null)
  for(const id of ['airfield','concourse','cargo']){
    down.add(id)
    wait(200)
    assert.equal(t.closed,'fallen',id)
    down.clear()
    wait(20)
    assert.equal(t.closed,null)
  }
  cab.standing=false
  wait(200)
  assert.equal(t.closed,'tower')
  // Whoever was on the way turns away and flies off to the south.
  const coming=t.planes.filter(a=>a.state==='approach'||a.state==='around'),away=t.planes.filter(a=>a.state==='leaving')
  assert.ok(away.length&&coming.every(a=>a.cleared),`${away.length} leave, ${coming.length} come`)
  assert.ok(away.every(({path})=>follow(path,path.long,{}).z>5000))
  assert.ok(events.every(e=>e.kind!=='notice'),'nobody has to read of it')
})

test('wrecks in a lane and on stands hold nobody up for good, even if nobody takes them away',()=>{
  const lanes=['P1','P2','P3','N'].map(id=>t=>{
    let plane=null
    for(let i=0;i<9000&&!plane;i++){t.move(.1);plane=t.planes.find(o=>o.stand?.lane===id&&o.state==='pushback'&&t.alleys[id].plane===o)}
    return [plane]
  })
  // A piece of a pier that has come down between the stands does the same.
  const ruin=(x,z)=>t=>{
    t.arena.structures={list:[],wrecks:new Set([{mass:9,p:{x,y:1,z},s:{x:14,y:1,z:9}}])}
    return []
  }
  for(const pick of [...lanes,t=>t.planes.filter(o=>o.state==='docked').slice(0,3),ruin(362,800),ruin(612,880)]){
    const {t,events}=airport(),lost=pick(t)
    for(const plane of lost)t.damage.lose(plane,null)
    t.watch.clear=()=>{}
    const last={touchdown:t.time,takeoff:t.time},where=lost.map(o=>o.stand.id).join()||[...t.arena.structures.wrecks][0].p.x,end=t.time+720
    while(t.time<end){
      t.move(.1)
      t.watch.step()
      for(const e of events)last[e.kind]=t.time
      events.length=0
    }
    for(const kind of ['touchdown','takeoff'])assert.ok(end-last[kind]<200,`wreck at ${where}: the last ${kind} was ${(end-last[kind]).toFixed(0)} s ago`)
  }
})

test('one that lands brakes for what it sees in time, and never stops from one step to the next',()=>{
  for(const near of [true,false]){
    const {t}=airport()
    let plane=null
    for(let i=0;i<6000&&!plane;i++){t.move(1/60*4);plane=t.planes.find(o=>o.state==='landed'&&o.v>58&&o.type!=='bizjet')}
    const x=plane.p.x+(near?120:plane.v**2/(2*paceOf(plane.type).stop)+260),z=plane.path.runway.z
    t.watch.survey=()=>{t.watch.things.splice(0,9,{x,z,r:3,hard:true})}
    t.watch.next=0
    let hit=false
    for(let i=0;i<60*40&&plane.state==='landed'&&!hit;i++){
      const before=plane.v,at=plane.p.x
      t.move(1/60)
      t.watch.step()
      assert.ok(before-plane.v<.2&&Math.abs(plane.p.x-at-plane.v/60)<.2,`from ${before.toFixed(0)} to ${plane.v.toFixed(0)} m/s at once`)
      hit=plane.v>9&&!!t.watch.meets(plane)
    }
    assert.equal(hit,near)
  }
})

test('only what lies on a runway, a lane or a stand is in the way, and the ruins beside them stay',()=>{
  const closes=(x,z)=>{const shut=new Set();shuts(x,z,2,shut);return [...shut].join()}
  for(const [x,z,what] of [[450,952,'A'],[362,800,'P1'],[920,1150,'920'],[100,740,'N'],[-500,826,'F']])assert.equal(closes(x,z),what)
  assert.ok(inTheWay(0,1064,2)&&inTheWay(600,1344,2)&&STANDS.every(a=>inTheWay(a.x,a.z,1)))
  // The piers, the roofs of the hangars and the grass.
  for(const [x,z] of [[480,780],[740,800],[-395,675],[0,1204],[420,1150],[-700,1270]])assert.ok(!inTheWay(x,z,1.5),`${x},${z}`)
})

test('without taxiway A nobody gets to the stands: the airport closes, and opens when it is free',()=>{
  const {t}=airport(),wait=seconds=>{for(let i=0;i<seconds*4;i++){t.time+=.25;t.watch.step()}}
  const piece={mass:9,p:{x:120,y:1,z:955},s:{x:9,y:1,z:9}}
  t.arena.structures={list:[],wrecks:new Set([piece])}
  wait(8)
  assert.equal(t.closed,null,'closed for something that is gone in a moment')
  wait(10)
  assert.equal(t.closed,'taxiway')
  piece.p.z=1000
  wait(20)
  assert.equal(t.closed,null)
})

test('burning fuel keeps everybody off a runway until it is out, a fire beside it does not',()=>{
  const {t}=airport(),[north,south]=t.strips,fire={p:{x:300,y:.1,z:1344},r:4,life:9},look=change=>{Object.assign(fire,change);t.watch.survey()}
  t.arena.fx={fires:[fire]}
  look({})
  assert.ok(south.blocks.length===1&&!north.blocks.length&&t.lands()===north.runway,'somebody lands in the flames')
  assert.equal(t.shut.size,0,'a lane is closed for good')
  look({p:{x:300,y:.1,z:1204}})
  assert.equal(south.blocks.length,0)
  look({p:{x:300,y:.1,z:1344},life:0})
  assert.equal(south.blocks.length,0)
})

test('no wing reaches the planes that are parked between the piers and taxiway A',()=>{
  const put=(type,x,z,yaw)=>({type,p:{x,z},q:{x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)}}),parked=REMOTE.map(r=>put(r.size,r.x,r.z,r.yaw)),spot={k:0}
  let least=Infinity,who=''
  const sweep=(name,type,path,from,to)=>{
    spot.k=0
    for(let s=from;s<to;s+=3){
      follow(path,s,spot)
      if(spot.z<830||spot.z>1000)continue
      const plane=put(type,spot.x,spot.z,spot.yaw)
      for(const o of parked)if(Math.abs(o.p.x-spot.x)<80){const d=gap(plane,o);if(d<least){least=d;who=`${name} at ${spot.x.toFixed(0)}, ${spot.z.toFixed(0)}`}}
    }
  }
  for(const stand of STANDS)for(const type of typesFor(stand)){
    for(const exit of EXITS)if(exit>=paceOf(type).exit){const path=arrivalPath(type,stand,exit);sweep(`${type} to ${stand.id}`,type,path,path.vacate,path.long)}
    const path=departurePath(type,stand);sweep(`${type} from ${stand.id}`,type,path,0,path.line)
  }
  assert.ok(parked.length>3&&least>1,`${least.toFixed(1)} metres: ${who}`)
})
