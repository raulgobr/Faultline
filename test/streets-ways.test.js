import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {abandonCar} from '../src/game/drivers.js'
import {stations} from '../src/game/stations.js'
import {edgeAt,edges,gates,nodes,reachedAt,resetSearch,spread,startFrom} from '../src/game/street-graph.js'
import {streetAt} from '../src/game/street-net.js'
import {laneCentre} from '../src/game/road-course.js'
import {carOf} from '../src/game/traffic.js'
import {join} from '../src/game/newcomers.js'
import {paintOf} from '../src/game/district-traffic.js'
import {AREAS,inWorld,onLand} from '../src/game/world.js'
import {inCountry} from '../src/game/crowd-streets.js'
import {PITCH,seeded,vec} from '../src/game/common.js'
import {rescueScene} from './helpers/rescue-scene.js'

await Physics.ready()
const dt=1/60,ahead=vec(0,0,-1),flat=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)

test('from every tunnel and every station a road leads into every district',()=>{
  const starts=[...gates.map(g=>[`tunnel ${g.x},${g.z}`,edgeAt(g.x,g.z,g.dir)]),
    ...stations.flatMap(s=>s.places.map(({edge},n)=>[`${s.id} ${n}`,edge]))],cut=[]
  for(const [name,edge] of starts){
    assert.ok(edge>=0,name)
    resetSearch()
    startFrom(edge,0)
    spread(20)
    for(const {id,left,right,top,bottom} of AREAS){
      const inside=n=>n.x>=left*PITCH&&n.x<=right*PITCH&&n.z>=top*PITCH&&n.z<=bottom*PITCH
      if(!edges.some(({to},e)=>reachedAt(e)<Infinity&&inside(nodes[to])))cut.push(`${name}: ${id}`)
    }
  }
  assert.deepEqual(cut,[])
})

// A city without traffic of its own, and a way to put a driver onto a road.
function place(t,areas,x,z){
  const events=(...e)=>arena.crowd?.event?.(...e),arena=new Arena('free',events,false,{areas}),player=new Player()
  t.after(()=>arena.dispose())
  player.eye.set(x,2,z)
  arena.trafficGrid.player=player
  arena.trafficGrid.around.waiting.length=0
  arena.trafficGrid.inflow={next:Infinity,gates:[]}
  for(const car of [...arena.cars])if(car.speed)arena.remove(car)
  let serial=7300
  const put=(kind,axis,line,sign,at,speed)=>{
    const plan={kind,paint:paintOf(kind,seeded(serial)),serial:serial++,axis,sign,street:streetAt(axis,line),speed,x:0,z:0}
    plan[axis?'x':'z']=at
    plan[axis?'z':'x']=laneCentre(plan)
    const car=carOf(plan,arena.trafficGrid)
    join(arena,car)
    return car
  }
  const step=()=>arena.step(dt,{origin:player.eye,dir:ahead})
  return {arena,player,put,step}
}

// The road from Goldfield to the quarry: x=840, from z=-1196 to z=-1380.
test('a crater holds up the traffic of a country road, and a fire engine drives around it',t=>{
  const {arena,player,put,step}=place(t,['goldfield','quarry','hills'],845,-1352)
  const r=arena.response=new Response(arena,player)
  const quiet=()=>{r.dispatch=r.advance=r.coolAt=1e9;r.level=5;r.hp=100;r.alarm=arena.time}
  r.lastKnown.copy(player.eye)
  const car=put('tipper',0,15,-1,-1212,10)
  const hole=arena.craters.hit(vec(car.p.x+.4,0,-1262),3.4)
  assert.ok(hole,'there is a hole in the road')
  const stop=-1262+3.4
  for(let i=0;i<60*9;i++){quiet();step()}
  const nose=car.p.z-car.s.z*.5
  assert.ok(!car.active&&nose>stop-.6&&car.p.z<-1225,`its nose is ${(nose-stop).toFixed(1)} m in front of the edge`)
  const engine=r.deploy('engine',r.lastKnown)
  assert.ok(engine?.route&&!engine.aboard,'an engine comes by road')
  const from=arena.time
  while(!engine.stopped&&arena.time-from<80){quiet();step()}
  assert.ok(engine.stopped&&!engine.dislodged&&engine.p.y>engine.s.y*.5-.1,'it has not fallen in')
  assert.ok(flat(engine.p,player.eye)<60,`${flat(engine.p,player.eye).toFixed(0)} m from the fire`)
})

test('on a country road and on a causeway a frightened driver gets out and runs',t=>{
  const {arena,player,put,step}=place(t,['goldfield','hills','quarry','meridian','oldtown','power'],845,-1290)
  const crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  const roads=[['farm road',1,-18,500],['quarry road',0,15,-1290],['causeway',1,-3,868]],stuck=[]
  for(const [name,axis,line,at] of roads){
    const car=put('car',axis,line,1,at,8),threat=car.p.clone()
    threat[axis?'x':'z']+=22
    step()
    assert.ok(abandonCar(arena,car,threat),`${name}: the door opens`)
    const a=crowd.people.at(-1),from=flat(a.p,threat)
    for(let i=0;i<60*9;i++){
      step()
      crowd.step(dt,player.eye,player)
    }
    const {x,z}=a.p,dry=onLand(x,z)||inCountry(x,z)
    if(a.dead||flat(a.p,threat)<from+14||!dry||!inWorld(x,z))stuck.push(`${name}: ${(flat(a.p,threat)-from).toFixed(0)} m further away${a.dead?', dead':''}${dry?'':', in the water'}`)
  }
  assert.deepEqual(stuck,[])
})

test('a house comes down in Meridian: drivers brake, set back or turn round, and some run',t=>{
  const horns=[],arena=new Arena('free',(kind,p,s,dir,obj)=>{
    if(kind==='horn')horns.push(obj)
    arena.crowd?.event?.(kind,p,s,dir,obj)
  },false,{areas:['meridian','oldtown','pier','power']})
  t.after(()=>arena.dispose())
  const crowd=arena.crowd=new Crowd(arena),player=new Player()
  // Between the two causeways, on the street behind the quay.
  const site=vec(1120,0,24)
  player.eye.set(1120,2,-70)
  arena.trafficGrid.player=player
  const step=()=>{arena.step(dt,{origin:player.eye,dir:ahead});crowd.step(dt,player.eye,player)}
  for(let i=0;i<60*4;i++)step()
  const near=()=>arena.cars.filter(c=>c.speed&&!c.quay&&flat(c.p,site)<75),begin=near().length
  assert.ok(begin>5,`${begin} drivers around the house`)
  arena.emit('collapse',vec(site.x,50,site.z),10)
  let braking=0,fleeing=0,turned=0,left=0
  for(let i=0;i<60*24;i++){
    step()
    for(const c of arena.cars){
      if(c.nerve?.mode==='brake')braking++
      if(c.nerve?.mode==='flee')fleeing++
      if(c.nerve?.drill)turned++
      if(c.abandoned)left++
    }
  }
  assert.ok(braking>0&&fleeing>0&&horns.length>0,`${braking} ${fleeing} ${horns.length}`)
  assert.ok(turned+left>0,'somebody set back, turned round or ran')
  assert.ok(arena.cars.every(c=>!c.active||!c.speed),'nobody is hit without a cause')
})

// Where somebody lies on the pavement, where the player stands, and what lies between there and the next tunnel.
const hurt={meridian:[1186.7,40,[1176,3,110],['oldtown','pier','power']],concourse:[640,626.7,[690,3,660],['airport','pier','oldtown']],
  highmoor:[178.7,-1420,[168,3,-1360],['hills']],goldfield:[794.7,-1100,[784,3,-1040],['hills']],pinewood:[-773.3,-1100,[-784,3,-1040],['hills','fort']]}
test('somebody hurt in a new district is found by an ambulance and taken along',()=>{
  const left=[]
  for(const [id,[x,z,eye,between]] of Object.entries(hurt)){
    const s=rescueScene(vec(...eye),AREAS.filter(a=>a.id===id||between.includes(a.id))),a=s.walker(x,z)
    s.run(.2)
    s.wound(a,true)
    const comes=s.run(75,()=>s.medics.crews[0]?.lead),saved=comes<Infinity?s.run(130,()=>s.score.rescued):Infinity
    if(!(comes<60&&saved<Infinity))left.push(`${id}: the crew gets out after ${comes.toFixed(0)} s, saved after ${saved.toFixed(0)} s`)
  }
  assert.deepEqual(left,[])
})
