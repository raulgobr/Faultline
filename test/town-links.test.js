import {test} from 'node:test'
import assert from 'node:assert/strict'
import {AIRPORT} from '../src/game/operations-airport.js'
import {stockPosts} from '../src/game/army-post.js'
import {Arena} from '../src/game/arena.js'
import {vec} from '../src/game/common.js'
import {absent} from '../src/game/missions-targets.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {areaAt} from '../src/game/world.js'

await Physics.ready()

// What the hunt and its aircraft lose with the airport, with Meridian and with the two
// supply posts, and the five operations there.
const ONCE='F-16s come once more, then never again'
function city(t,areas,level=0){
  const news=[],player=new Player()
  let arena
  arena=new Arena('free',(...a)=>{
    if(arena?.listeners)hearSystems(arena,...a)
    if(a[0]==='notice')news.push([a[4].text,a[4].sub])
  },false,{areas})
  t.after(()=>arena.dispose())
  const r=arena.response=new Response(arena,player)
  Object.assign(r,{level,points:level*300,coolAt:Infinity})
  createSystems(arena,player)
  const order={origin:player.eye,dir:vec(0,0,1),weapon:0,fire:false}
  const run=(seconds,each)=>{for(let i=Math.round(seconds/dt);i>0;i--){arena.step(dt,order);each?.()}}
  return {arena,player,r,news,run,fall:id=>{arena.districts.of(id).down=true}}
}
// The post of command alone, a look each time.
const look=({arena,r},seconds)=>{for(let i=0;i<seconds;i++){arena.time+=1;r.command.step()}}
const begin=(id,{arena,player})=>{
  const mission=AIRPORT.find(m=>m.id===id),found=mission.find(arena)
  assert.ok(!absent(found),id+' '+found)
  return {mission,found,goals:mission.goals(found,arena,player)}
}

test('with a deep crater in both strips the F-16s come once more, over the sea and for one pass, and then never again',t=>{
  const scene=city(t,['airfield'],6),{arena,player,r,news,run}=scene,jets=new Set(),starts=[]
  player.eye.set(0,320,0)
  r.lastKnown.copy(player.eye)
  for(const kind of Object.keys(r.reserve))if(kind!=='fighter')r.reserve[kind]=Infinity
  arena.craters.hit(vec(120,.25,1064),22)
  look(scene,1)
  assert.deepEqual(news,[])
  arena.craters.hit(vec(-300,.25,1344),22)
  look(scene,2)
  assert.deepEqual(news,[['Both runways are broken',ONCE]])
  run(75,()=>{
    r.seenAt=arena.time
    for(const u of r.units)if(u.kind==='fighter'&&!jets.has(u)){jets.add(u);starts.push(u.p.clone())}
  })
  assert.ok(jets.size===2&&[...jets].every(u=>u.passes<=1&&!r.units.includes(u)),`${jets.size} jets, ${r.units.length} units`)
  assert.ok(starts.every(p=>p.z>1400),'they come from the south')
  assert.ok(!r.command.jets&&r.command.late('fighter',arena.time)&&!r.command.late('helicopter',arena.time))
  assert.equal(news.length,1)
})

test('the same follows from a fallen tower and from the end of The Runways, and it is told once',t=>{
  for(const [cause,text] of [['tower','The control tower is silent'],['airfield','The Runways are closed']]){
    const scene=city(t,['cargo','airfield'],6),{arena,r,news,fall}=scene
    look(scene,1)
    if(cause==='tower')arena.structures.list.find(s=>s.def===arena.city.flightTower).ids.get('cab').standing=false
    else fall(cause)
    look(scene,3)
    assert.deepEqual(news,[[text,ONCE]])
    assert.ok(r.command.jets&&r.command.launch())
    look(scene,16)
    assert.ok(!r.command.jets,cause)
  }
})

test('without Breakwater Field helicopters fly home after a minute, and without a supply post the next truck comes 30 seconds later',t=>{
  const scene=city(t,['airport'],5),{arena,r,news,fall}=scene,gone=[]
  stockPosts(arena)
  assert.equal(arena.city.places.filter(p=>p.name==='Supply post').length,2)
  r.depart=u=>gone.push(u)
  r.units=[40,61].map(age=>({kind:'helicopter',hp:100,age,p:vec(0,60,0)}))
  look(scene,2)
  assert.ok(!gone.length&&!news.length)
  fall('airport')
  look(scene,1)
  assert.ok(gone.length===1&&gone[0].age===61&&r.reserve.helicopter>arena.time+15)
  const before=Math.max(r.reserve.truck??0,arena.time)
  for(const o of [...arena.supplies[0].goods])o.uprooted()
  look(scene,2)
  assert.ok(Math.abs(r.reserve.truck-before-30)<=2,`${r.reserve.truck-before} s`)
  assert.deepEqual(news.map(([text])=>text),['Helicopters cannot refuel','Supply post destroyed'])
})

test('each of the five operations waits in its own district, with goals that can be read',t=>{
  const scene=city(t,['airport','concourse','cargo','airfield','meridian']),{arena,run}=scene
  run(1)
  assert.equal(AIRPORT.length,5)
  for(const {id,district,spot} of AIRPORT){
    const {found,goals}=begin(id,scene),places=[spot(found,arena)].flat(),marks=[]
    assert.ok(places.some(p=>areaAt(p.x,p.z)?.id===district),id)
    for(const goal of goals){
      goal.look(.1)
      goal.marks?.((p,text)=>marks.push(Number.isFinite(p.x+p.y+p.z)&&!!text))
      assert.ok(goal.text.length>3&&goal.text.length<60&&!goal.failed&&(goal.keep||goal.progress<1),`${id}: ${goal.text}`)
    }
    assert.ok(marks.length&&marks.every(Boolean),id)
  }
  // Nobody takes one of the two jets that wait for an order.
  assert.equal(arena.garage.filter(a=>a.kind==='jet').length,0)
})

// Five bolts at one part, from the side to which it has to fall, and then it lies still.
function fell(scene,goal,id,side){
  const {arena,run}=scene,m=goal.targets[0].obj.ids.get(id),p=m.p.clone().addScaledVector(side,(m.s.x+m.s.z)*.25)
  let wait=0
  const watch=()=>{if((wait+=dt)>.1){goal.look(wait);wait=0}}
  for(let n=0;n<9&&m.standing;n++){
    arena.blast(p.clone(),9.65,side.clone().negate(),{obj:m,p,normal:side.clone()},null,{kind:'impulse'})
    run(.3,watch)
  }
  for(let i=0;i<30&&goal.progress<1&&!goal.failed;i++)run(1,watch)
}
test('the control tower falls to the side where it is hit: across Freight Road, or the wrong way',t=>{
  for(const [side,won] of [[vec(0,0,1),true],[vec(1,0,0),false]]){
    const scene=city(t,['cargo']),{goals:[goal]}=begin('blindsky',scene)
    fell(scene,goal,'shaft0',side)
    assert.ok(won?goal.progress===1&&!goal.failed:!!goal.failed,`${goal.progress} ${goal.failed}`)
  }
})
test('the Needle lies down over Lake Park, and the opera stays whole',t=>{
  const scene=city(t,['meridian']),{goals:[goal,opera]}=begin('needle',scene)
  fell(scene,goal,'shaft5',vec(1,0,0))
  opera.look(.1)
  assert.ok(goal.progress===1&&!goal.failed&&!opera.failed,`${goal.progress} ${goal.failed} ${opera.failed}`)
})

test('a shot beside the terminal warns the travelers, and the roof has to wait until half of them are out',t=>{
  const scene=city(t,['concourse']),{arena}=scene
  arena.crowd={people:Array.from({length:40},(_,i)=>({dead:false,p:vec(450+i*8,1,660)})),armed:[]}
  const play=()=>{
    const {goals}=begin('lastcall',scene),[alarm,out]=goals
    return {alarm,out,look(){arena.time+=1;for(const goal of goals)goal.look(1)}}
  }
  const first=play()
  arena.emit('shoot',vec(610,2,480),1,vec(0,1,0))
  first.look()
  assert.equal(first.alarm.progress,0,'far away nobody hears it')
  arena.emit('shoot',vec(610,2,625),1,vec(0,1,0))
  first.look()
  first.look()
  assert.ok(first.alarm.progress===1&&first.out.progress===0)
  for(const a of arena.crowd.people.slice(0,20))a.p.z=600
  first.look()
  assert.equal(first.out.progress,1)
  const early=play()
  for(const s of arena.structures.list.filter(s=>s.name==='Breakwater International').slice(0,4))s.ids.get('roofA').standing=false
  early.look()
  assert.equal(early.out.failed,'The roof fell on the travelers')
})

test('who has flown 400 meters before the first star has borrowed the helicopter, and with a star the tower has noticed him',t=>{
  const scene=city(t,['airport']),{player,r,run}=scene
  run(1)
  for(const star of [false,true]){
    const {found:{target},goals:[seat,away]}=begin('wings',scene)
    player.craft={obj:target.obj,hp:80,maxHp:100,flight:{down:true}}
    player.eye.set(-116,3,642)
    for(const goal of [seat,away])goal.look(.1)
    assert.ok(seat.progress===1&&away.progress===0)
    player.craft.flight.down=false
    player.eye.x+=star?200:410
    r.level=star?1:0
    away.look(.1)
    assert.ok(star?away.failed==='The tower noticed you':away.progress===1&&!away.failed)
    player.craft=null
  }
})
