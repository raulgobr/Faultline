import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Crowd} from '../src/game/crowd.js'
import {Effects} from '../src/game/effects.js'
import {Score} from '../src/game/score.js'
import {vec} from '../src/game/common.js'
import {MOOD} from '../src/game/crowd-mood.js'
import {held} from '../src/game/crowd-spots.js'
import {displayWalk} from '../src/game/crowd-motion.js'
import {Bridge} from '../src/game/ramp-bridge.js'
import {toStand} from '../src/game/ramp-plan.js'
import {GATES} from '../src/game/areas/concourse-plan.js'
import {inCountry} from '../src/game/crowd-streets.js'
import {deckBelow} from '../src/game/crowd-halls.js'
import {WALKS} from '../src/game/crowd-trails.js'
import {heightAt,normalAt} from '../src/game/terrain.js'
import {WATER,landAt} from '../src/game/world.js'
import {shoreCity} from './helpers/shore-city.js'

const dt=1/60,ISLE=vec(0,1.7,0)
function town(ids,systems={}){
  const arena={fx:new Effects(),city:shoreCity(ids),score:new Score(),projectiles:[],wells:[],cars:[],
    physics:{ray:()=>null},response:{units:[],shots:[]},emit(){},...systems}
  const crowd=new Crowd(arena)
  arena.crowd=crowd
  return {arena,crowd}
}
// With everything that the builders have put there.
async function built(areas){
  await Physics.ready()
  const arena=new Arena('free',()=>{},false,{areas}),crowd=new Crowd(arena)
  arena.crowd=crowd
  return {arena,crowd}
}
const run=(crowd,seconds,eye)=>{for(let i=0;i<seconds*60;i++)crowd.step(dt,eye)}
const flat=(a,p)=>Math.hypot(a.p.x-p.x,a.p.z-p.z)
// The middle of every new district. That of the airfield is a runway, and its people
// are at the fence along the ring road.
const MIDDLES={concourse:[620,616],cargo:[-672,616],airfield:[0,1456],meridian:[1176,0],pinewood:[-868,-1064],
  highmoor:[84,-1456],goldfield:[784,-1036],quarry:[868,-1512]}

test('two seconds after the player has landed anywhere in the new districts there are people around them',()=>{
  const {crowd}=town(Object.keys(MIDDLES))
  for(const [id,[x,z]] of Object.entries(MIDDLES)){
    const eye=vec(x,1.7,z)
    run(crowd,2,eye)
    const near=crowd.people.filter(a=>flat(a,eye)<60)
    assert.ok(near.length>=3,`${near.length} people in the middle of ${id}`)
    assert.ok(crowd.people.length<=crowd.sleep.most,'and not more awake than the island alone has')
  }
})

test('nobody stands in the water, in a wall or above the ground after a while',async()=>{
  const {crowd}=await built(['meridian','pinewood','highmoor','goldfield','quarry'])
  for(const id of ['meridian','pinewood','highmoor','goldfield','quarry']){
    const [x,z]=MIDDLES[id]
    const {solids}=crowd.districts.find(d=>d.area.id===id)
    for(let i=0;i<12;i++){
      run(crowd,1,vec(x,1.7,z))
      // Nobody takes the short way through a wall, a stall or a house either.
      for(const {p,stay,indoor} of crowd.people)if(!stay&&!indoor)
        assert.ok(!solids.blocked(p.x,p.z,p.x+.01,p.z,-.05),`${id}: in a wall at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`)
    }
    for(const a of crowd.people){
      const {p}=a,ground=inCountry(p.x,p.z)?heightAt(p.x,p.z):0
      assert.ok(landAt(p.x,p.z)||inCountry(p.x,p.z)&&ground>WATER,`${id}: somebody in the water at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`)
      assert.ok(p.y-ground>-.3&&p.y-ground<.75,`${id}: ${(p.y-ground).toFixed(2)} m above the ground at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`)
    }
  }
})

test('in the old terminal people stand in line at the desks and sit on the seats, one to a place',async()=>{
  const {crowd}=await built(['airport']),eye=vec(56,1.7,590)
  run(crowd,1,eye)
  const {groups}=crowd.spots,lines=groups.filter(g=>g.line),taken=groups.flatMap(g=>g.places).filter(held)
  assert.ok(lines.length>=4,'the desks have lines')
  assert.ok(lines.some(g=>g.places.filter(held).length>1),'somebody waits behind somebody')
  const seated=crowd.people.filter(a=>a.seated===1&&a.stay?.sits)
  assert.ok(seated.length>5,`${seated.length} sit`)
  assert.ok(new Set(taken.map(p=>p.who)).size===taken.length)
  for(const {who,p} of taken)if(who.act===MOOD.WAITING)assert.ok(flat(who,p)<.6&&who.speed<1)
  assert.ok(taken.every(({who,group})=>group.staff||who.style.trade!=='worker'),'somebody waits among the passengers in a hard hat')
})

test('a line moves up when the first one has been served, and the last place is for the next one',async()=>{
  const {crowd}=await built(['airport']),eye=vec(56,1.7,590)
  run(crowd,1,eye)
  // One in which nobody is moving up just now.
  const g=crowd.spots.groups.find(g=>g.line&&held(g.places[0])&&held(g.places[1])),{places}=g,[first,second]=places.map(p=>p.who)
  g.next=0
  run(crowd,5,eye)
  assert.ok(first.stay!==places[0]&&flat(first,places[0].p)>1,'the first one has gone')
  assert.ok(second.stay===places[0]&&flat(second,places[0].p)<.6,'the second one is the first now')
})

test('whoever goes home for the night leaves the line to the others',async()=>{
  // Nobody vanishes closer to the player than this.
  const {arena,crowd}=await built(['airport']),eye=vec(56,1.7,690)
  run(crowd,1,eye)
  const places=crowd.spots.near.filter(g=>g.line).flatMap(g=>g.places),waiting=places.filter(held).map(p=>p.who)
  arena.look='night'
  run(crowd,9,eye)
  const gone=waiting.filter(a=>!crowd.people.includes(a))
  assert.ok(gone.length>0,'some of them are at home')
  assert.ok(places.every(({who})=>!gone.includes(who)),'and nobody stands behind their empty place')
  arena.look='day'
  run(crowd,9,eye)
  assert.ok(gone.some(a=>crowd.people.includes(a)),'they come back by day')
  assert.ok(crowd.people.every(a=>a.act!==MOOD.WAITING||a.stay),'and walk on')
})

test('a bang empties the lines and the seats at once, and the places are free again',async()=>{
  const {crowd}=await built(['airport']),eye=vec(56,1.7,590)
  run(crowd,1,eye)
  const g=crowd.spots.groups.find(g=>g.line&&g.places.filter(held).length>1),was=g.places.filter(held).map(p=>p.who)
  crowd.event('blast',g.places[0].p.clone().setY(1),3)
  run(crowd,3,eye)
  assert.ok(was.every(a=>a.dead||a.stay===null),'nobody waits on')
  assert.ok(was.some(a=>!a.dead&&flat(a,g.places[0].p)>4),'they run')
  assert.equal(crowd.people.filter(a=>a.panic>0&&a.seated).length,0)
  assert.ok(g.places.every(p=>!held(p)))
})

test('people leave a desk or a seat that has been knocked over',async()=>{
  const {crowd}=await built(['airport']),eye=vec(56,1.7,590)
  run(crowd,1,eye)
  const g=crowd.spots.groups.find(g=>!g.line&&!g.staff&&g.places.filter(held).length>0),was=g.places.filter(held).map(p=>p.who)
  g.thing.p.x+=1.5
  run(crowd,3,eye)
  assert.ok(g.shut&&was.every(a=>a.stay?.group!==g&&a.act!==MOOD.WAITING))
})

test('hikers walk the footpaths at the height of the ground and never along a cliff, and only those nearby are awake',()=>{
  const {crowd}=town(['highmoor','pinewood','goldfield']),out=crowd.districts.filter(d=>d.wild)
  assert.equal(out.length,WALKS.length,'every footpath has its walkers')
  assert.ok(out.reduce((sum,d)=>sum+d.folk.people,0)<140,'a handful, not a procession')
  const {p}=out[0].nodes[out[0].nodes.length>>1],eye=p.clone().setY(p.y+1.7),wild=()=>crowd.people.filter(a=>a.wild)
  run(crowd,2,eye)
  assert.ok(wild().length>1&&wild().length<40,`${wild().length} hikers`)
  const before=wild().map(a=>[a,a.p.clone()])
  run(crowd,10,eye)
  for(const {p} of wild()){
    assert.ok(Math.abs(p.y-heightAt(p.x,p.z))<.05,`${(p.y-heightAt(p.x,p.z)).toFixed(2)} m off the ground`)
    const steep=Math.acos(normalAt(p.x,p.z).y)*180/Math.PI
    assert.ok(steep<41,`${steep.toFixed(0)} degrees steep at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`)
  }
  assert.ok(before.filter(([a,p])=>flat(a,p)>5).length>0,'they walk')
  assert.ok(wild().every(a=>flat(a,eye)<220))
  // Where the cable car arrives there are always some.
  run(crowd,2,vec(-58,393.7,-1945))
  assert.ok(wild().length>6&&wild().filter(a=>a.p.y>385).length>6,`${wild().length} at the summit`)
  run(crowd,2,ISLE)
  assert.equal(wild().length,0)
})

test('with the player in the old centre nothing of all this is worked through',()=>{
  const {crowd}=town([...Object.keys(MIDDLES),'docks','pier','oldtown','airport','power']),island=crowd.people.length
  run(crowd,2,ISLE)
  assert.ok(crowd.people.length<=island+24,`${crowd.people.length} awake, ${island} on the island`)
  assert.equal(crowd.spots.near.length,0)
  assert.equal(crowd.people.filter(a=>a.wild||a.stay).length,0)
  assert.equal(crowd.exodus.zones.length,0)
})

// The large terminal: a hall at street level, a floor above it and two piers.
const HALL=vec(610,1.9,655)
test('the terminal is one net of walks from the forecourt over the stairs to the last gate, clear of everything that stands there',async()=>{
  const {crowd}=await built(['concourse']),d=crowd.districts.find(d=>d.area.id==='concourse')
  const up=d.nodes.filter(n=>n.deck),low=d.nodes.filter(n=>!n.deck&&n.p.z>640&&n.p.z<686),seen=new Set([low[0]])
  for(const n of seen)for(const m of n.links)seen.add(m)
  assert.ok(up.length>300&&low.length>200,`${up.length} corners upstairs, ${low.length} in the hall`)
  assert.ok(up.filter(n=>seen.has(n)).length>up.length*.85,'stairs lead up there')
  assert.ok(d.nodes.some(n=>n.p.z<628&&seen.has(n)),'doors lead out')
  assert.ok(up.some(n=>n.p.z>860&&seen.has(n)),'and one gets to the end of a pier')
  for(const n of up)for(const m of n.links)if(m.deck)
    assert.ok(!d.halls.solids.blocked(n.p.x,n.p.z,m.p.x,m.p.z,.3),`something stands at ${n.p.x.toFixed(0)}, ${n.p.z.toFixed(0)}`)
})

test('people upstairs stay on their floor, whoever takes the stairs gets up there, and nobody takes one that has come down',async()=>{
  const {arena,crowd}=await built(['concourse']),d=crowd.districts.find(d=>d.area.id==='concourse')
  arena.structures={list:arena.city.structures.map(s=>({members:s.members.map(m=>({id:m.id,standing:true}))}))}
  run(crowd,1,HALL)
  const climbers=crowd.people.filter(a=>!a.stay&&a.p.y<1&&a.p.z>640&&a.p.z<686).slice(0,12),stairs=d.nodes.filter(n=>n.stair&&!n.deck)
  assert.ok(climbers.length>7&&stairs.length>1,`${climbers.length} walk in the hall, ${stairs.length} flights`)
  climbers.forEach((a,i)=>{const foot=stairs[i%stairs.length];a.p.copy(foot.p);a.from=foot;a.dest=foot.links.find(n=>n.stair);a.mate=null})
  let high=0
  for(let i=0;i<30;i++){
    run(crowd,.5,HALL)
    for(const a of crowd.people){
      if(a.p.y<1||a.dead)continue
      const on=a.from?.stair&&a.dest.stair
      high=Math.max(high,a.p.y)
      assert.ok(!a.airborne&&(on||Math.abs(a.p.y-deckBelow(crowd,a.p))<.3||!deckBelow(crowd,a.p)&&a.p.y<6),`${a.p.y.toFixed(2)} at ${a.p.x.toFixed(1)}, ${a.p.z.toFixed(1)}`)
    }
  }
  // They queue on the flights, so the last ones are still on their way.
  const upstairs=climbers.filter(a=>a.p.y>5).length,climbing=climbers.filter(a=>a.p.y>4).length
  assert.ok(upstairs>=climbers.length*.5&&climbing>=climbers.length*.7,`${upstairs} of ${climbers.length} are up, ${climbing} nearly`)
  // A crater in the hall below is not the ground under their feet.
  const above=crowd.people.find(a=>a.p.y>5.5&&!a.dead&&a.speed>.5),{p,feet}=displayWalk(above,{alpha:1},dt,0,{heightAt:()=>-.6})
  assert.ok(Math.abs(p.y-above.p.y)<.05&&feet.every(f=>Math.abs(f.height)<.1),`${p.y.toFixed(2)} drawn, ${above.p.y.toFixed(2)} high`)
  const flight=d.halls.stairs[0],{foot,top}=flight
  arena.structures.list[flight.of].members.find(m=>m.id===flight.id).standing=false
  run(crowd,1.2,HALL)
  assert.ok(!foot.links.includes(top)&&!top.links.includes(foot),'the way up is still there')
})

test('passengers come out through the bridge once it is at the door, and the line goes aboard before the plane leaves',async()=>{
  const {arena,crowd}=await built(['concourse']),[g]=crowd.gates.list,eye=vec(g.hall.x,7.3,g.hall.z+5)
  const plane={ready:130,dead:false,state:'docked'},spot={plane,state:'free',since:0},air={time:0,planes:[plane],closed:null,stands:new Map([[g.id,spot]])}
  const bridge=new Bridge(GATES.find(gate=>gate.id===g.id).stand),{at,cab}=bridge,bridges=new Map([[g.id,bridge]])
  Object.assign(arena,{airtraffic:air,ramp:{bridges}})
  // Metres from the middle of the bridge: from the wall to the round house and on to the cab.
  const aside=({x,z})=>{
    const p=toStand(bridge.stand,x,z),line=[[at.x,at.wall],[at.x,at.z],[cab.x,cab.z]]
    return Math.min(...[0,1].map(i=>{
      const [[ax,az],[bx,bz]]=[line[i],line[i+1]],u=bx-ax,v=bz-az,t=Math.max(0,Math.min(1,((p.x-ax)*u+(p.z-az)*v)/(u*u+v*v)))
      return Math.hypot(p.x-ax-u*t,p.z-az-v*t)
    }))
  }
  const fly=seconds=>{for(let i=0;i<seconds*60;i++){
    air.time+=dt
    bridge.step(dt)
    crowd.step(dt,eye)
    for(const {a} of crowd.gates.under)if((a.p.x-g.door.x)*g.out>.4)assert.ok(aside(a.p)<1.2,`${aside(a.p).toFixed(1)} m beside the bridge`)
  }}
  fly(5)
  assert.ok(g.group.gate,'the gate is closed without a plane')
  Object.assign(spot,{state:'docked',since:5})
  bridge.serve('narrow')
  fly(18)
  assert.ok(bridge.reach<1&&crowd.gates.made===0,'nobody comes out while the bridge is on its way')
  fly(32)
  const came=crowd.gates.made
  assert.ok(came>8,`${came} have come out`)
  assert.ok(crowd.people.some(a=>Math.abs(a.p.x-g.hall.x)<8&&Math.abs(a.p.z-g.hall.z)<12),'and are in the pier')
  fly(75)
  assert.ok(g.aboard.length>4,`${g.aboard.length} have gone aboard`)
  assert.ok(g.aboard.every(a=>!crowd.people.includes(a)))
  // The next plane brings them back.
  const old=g.aboard.slice(),{made}=crowd.gates
  Object.assign(spot,{since:air.time})
  plane.ready=air.time+200
  fly(30)
  assert.ok(old.filter(a=>crowd.people.includes(a)).length>4,`${old.filter(a=>crowd.people.includes(a)).length} of ${old.length} are back`)
  assert.ok(crowd.gates.made===made||!g.aboard.length,'and nobody new before they are all out')
  // The bridge falls: whoever is inside falls with it, and the gate is closed.
  const inside=crowd.gates.under.filter(({a})=>(a.p.x-g.door.x)*g.out>.4).map(o=>o.a)
  bridges.delete(g.id)
  fly(.1)
  assert.ok(g.group.gate&&inside.every(a=>a.airborne||a.p.y<g.door.y-.01),'somebody stands in the air')
})

test('the alarm of the terminal sends everybody out through the doors, and nobody back in',async()=>{
  const {arena,crowd}=await built(['concourse'])
  run(crowd,1,HALL)
  const inside=a=>a.p.x>405&&a.p.x<815&&a.p.z>640&&a.p.z<700,before=crowd.people.filter(a=>inside(a)&&a.role==='civilian')
  assert.ok(before.length>150,`${before.length} in the hall`)
  crowd.event('terminalAlarm',vec(610,8,750),3,null,{})
  run(crowd,1,HALL)
  assert.equal(crowd.exodus.zones.length,0,'the alarm of something else')
  crowd.event('terminalAlarm',vec(610,8,750),3,null,arena.city.concourse)
  run(crowd,50,HALL)
  const left=before.filter(a=>inside(a)&&!a.dead).length
  assert.ok(left<before.length*.25,`${left} of ${before.length} are still in there`)
  assert.equal(crowd.people.filter(a=>inside(a)&&a.stay).length,0,'nobody waits in line')
})
