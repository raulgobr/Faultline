import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Craters} from '../src/game/craters.js'
import {Score} from '../src/game/score.js'
import {BASE} from '../src/game/pay.js'
import {Physics,halfExtent,stepSize as dt} from '../src/game/physics.js'
import {TrafficGrid,traffic} from '../src/game/traffic.js'
import {district} from '../src/game/district.js'
import {AREAS} from '../src/game/world.js'
import {ID,PITCH,rot,seeded,vec} from '../src/game/common.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {createRides} from '../src/game/areas/pier-rides.js'
import {PRICE,HUB} from '../src/game/areas/pier-wheel.js'
import {Roll} from '../src/game/areas/pier-roll.js'
import {dropHeight} from '../src/game/areas/pier-spinners.js'

await Physics.ready()
const X=vec(1),Z=vec(0,0,1)

// The finished plan, for the tests that only look at it.
const bare=district({areas:false}),city=district({areas:['pier']})
const mine={
  props:city.props.slice(bare.props.length),fixed:city.fixed.slice(bare.fixed.length),towers:city.towers.filter(b=>b.area==='pier'),
  structures:city.structures.filter(s=>s.area==='pier')
}
const members=mine.structures.flatMap(s=>s.members)

// The builder of the districts asks for each of them in turn, so the clock runs
// from the question about this one to the next question.
function buildTime(){
  let from=0,took=0
  district({areas:Object.assign(['pier'],{includes(id){
    if(from){took=performance.now()-from;from=0}
    if(id!=='pier')return false
    from=performance.now()
    return true
  }})})
  return took
}
test('the district stays within its budget and is built in a few milliseconds',t=>{
  // The best of a few, because other things run on this machine as well.
  const took=Math.min(...[1,2,3,4,5].map(buildTime))
  t.diagnostic(`built in ${took.toFixed(0)} ms`)
  assert.ok(took>0&&took<150,`it takes ${took.toFixed(0)} ms`)
  assert.ok(mine.towers.length<=16&&mine.towers.reduce((n,b)=>n+b.nx*b.nz*b.rows.length,0)<=900)
  assert.ok(mine.props.length<=350,`${mine.props.length} props`)
  assert.ok(mine.structures.length<=40&&members.length<=500,`${mine.structures.length} structures, ${members.length} members`)
  assert.ok(mine.fixed.length<=6000,`${mine.fixed.length} parts on the ground`)
})

test('nothing stands on a street',()=>{
  const {streets}=AREAS.find(a=>a.id==='pier')
  const roads=[...streets,[1,3,9,14]].map(([axis,line,from,to])=>axis?[from*PITCH,to*PITCH,line*PITCH-7.5,line*PITCH+7.5]:[line*PITCH-7.5,line*PITCH+7.5,from*PITCH,to*PITCH])
  const onRoad=(x,z,w,d)=>roads.some(([a,b,c,e])=>x+w>a+.01&&x-w<b-.01&&z+d>c+.01&&z-d<e-.01)
  for(const b of mine.towers)assert.ok(!onRoad(b.x,b.z,b.w/2,b.d/2),b.name)
  for(const o of mine.props){
    // The arm of a street lamp reaches over the road, its post does not.
    const post=o.kind==='lamp'||o.kind==='tree',w=post?.2:halfExtent(o.s,o.q??ID,X),d=post?.2:halfExtent(o.s,o.q??ID,Z)
    assert.ok(!onRoad(o.p.x,o.p.z,w,d),`${o.kind} at ${o.p.x.toFixed(1)}, ${o.p.z.toFixed(1)}`)
  }
  for(const s of mine.structures){
    const turn=rot(0,s.yaw)
    for(const m of s.members)for(const a of m.parts){
      if(a.p.y-halfExtent(a.s,a.q,vec(0,1))>5)continue
      const p=a.p.clone().applyQuaternion(turn),q=turn.clone().multiply(a.q)
      assert.ok(!onRoad(s.x+p.x,s.z+p.z,halfExtent(a.s,q,X),halfExtent(a.s,q,Z)),`${s.name} ${m.id}`)
    }
  }
})

test('every member of a structure is carried by one that exists, down to the ground',()=>{
  for(const s of mine.structures){
    const byId=new Map(s.members.map(m=>[m.id,m]))
    assert.equal(byId.size,s.members.length,`${s.name} has an id twice`)
    for(const m of s.members){
      assert.ok(m.on.every(id=>byId.has(id)),`${s.name} ${m.id}`)
      assert.ok((m.needs??1)<=Math.max(1,m.on.length)&&m.mass>0&&m.parts.length>0,`${s.name} ${m.id}`)
      let at=m
      for(let i=0;at.on.length;i++){assert.ok(i<20,`${s.name} ${m.id} hangs in a circle`);at=byId.get(at.on[0])}
    }
  }
})

// The square and the avenue with the wheel, and nothing else. The frames are a
// stand-in for the structures of steelwork.js: what is in `cut` has fallen.
function scene(t,{towers=[],cars=[],props=[],rides=null,people=null}={}){
  const frame={name:'Wheel frames',members:[]},cut=new Set(),events=[]
  const plan=rides??{wheel:{x:560,z:382,frame,ramp:22,course:560}}
  const a=Object.assign(Object.create(Arena.prototype),{
    physics:new Physics(),city:{props,towers,fixed:[],parks:[],bridges:[],expanded:false,rides:plan},cars,objects:[...cars,...props],score:new Score(),
    emit:(kind,p,size,dir,obj)=>{events.push({kind,at:a.time,p:p?.clone?.(),size,obj});for(const s of a.listeners??[])s.event(kind,p,size,dir,obj)},time:0,random:seeded(7),
    trafficGrid:new TrafficGrid(car=>a.activate(car)),active:new Set(),rubble:new Set(),changed:new Set(),ruinOwners:new Set(),settling:new Set(),
    strikes:[],projectiles:[],wells:[],meteors:[],bridges:[],lamps:[],ruins:[],falling:[],cooldowns:Array(8).fill(0),heat:0,overheat:0,cutDelay:0,
    unitImpacts:new WeakMap(),revision:0,ruinRevision:0,salvos:0,held:null,beam:null
  })
  t.after(()=>{for(const s of a.systems??[])s.dispose?.();a.systems=null;a.dispose()})
  a.craters=new Craters(a)
  a.physics.expandHarbor()      // the ground of the shores
  a.setupColliders()
  const ids={get:id=>({id,standing:!cut.has(id)})}
  a.structures={list:[frame,...(plan.defs??[])].map(def=>({def,ids,members:[],p:vec(),radius:0}))}
  if(people)a.crowd={people,kill:people.kill}
  const player={craft:null},system=createRides(a,player)
  a.systems=[system];a.listeners=[system]
  const input={origin:vec(600,40,300),dir:vec(0,1,0)}
  const run=(seconds,until=()=>false)=>{
    for(let i=0;i<Math.round(seconds/dt)&&!until();i++)a.step(dt,input)
  }
  return {a,events,cut,run,system,wheel:system.wheel,count:kind=>events.filter(e=>e.kind===kind).length}
}

test('ramp and stairs rise towards the wheel, for the eye and for the feet',()=>{
  const {z}=city.rides.wheel,tilted=a=>a.q&&Math.abs(a.q.x)>.05
  const ways=mine.props.filter(o=>o.kind==='deck'&&o.hulls.some(tilted))
  assert.equal(ways.length,2)
  for(const o of ways){
    const inward=Math.sign(z-o.p.z),rise=a=>{const v=vec(0,0,1).applyQuaternion(a.q);return v.y/v.z*inward}
    const treads=o.parts.filter(a=>a.s.x>4&&a.s.y<.2&&a.s.z>.3).sort((a,b)=>(a.p.z-b.p.z)*inward)
    assert.ok(rise(o.hulls[0])>.1,'the solid slope falls towards the wheel')
    assert.ok(treads.length===1?rise(treads[0])>.1:treads.every((a,i)=>!i||a.p.y>treads[i-1].p.y),'what one sees falls towards the wheel')
  }
})

test('the wheel turns slowly on its frames and nothing else moves it',t=>{
  const {wheel,run}=scene(t),from=wheel.angle
  run(6)
  assert.ok(!wheel.loose&&wheel.p.y===HUB&&wheel.p.x===560)
  const round=Math.PI*2/Math.abs((wheel.angle-from)/6)
  assert.ok(round>30&&round<80,`once around in ${round.toFixed(0)} s`)
  // Every gondola hangs upright and clear of the boarding deck.
  assert.ok(wheel.tubs.every(o=>o.on&&o.p.y-2.7>2.5&&Math.abs(o.q.x)<1e-6))
})

test('without its bearings the wheel drops, rolls up the avenue, falls over and is paid for once',t=>{
  const {a,wheel,run,cut,count,events}=scene(t)
  run(1)
  const before=a.score.total
  cut.add('headA').add('headB')
  run(1)
  assert.ok(wheel.loose,'it still hangs in the air')
  run(9)
  assert.ok(wheel.p.z<350&&Math.abs(wheel.p.x-560)<3,`at ${wheel.p.x.toFixed(1)}, ${wheel.p.z.toFixed(1)}`)
  assert.ok(wheel.roll.speed>4&&wheel.roll.speed<12)
  assert.ok(wheel.tubs.some(o=>!o.on),'no gondola was torn off')
  const paid=a.score.total-before
  assert.ok(paid>=PRICE*BASE&&paid<PRICE*BASE*2,`${paid} points`)
  assert.equal(count('notice'),1)
  run(90,()=>wheel.gone)
  assert.ok(wheel.gone,'it never comes to rest')
  assert.ok(wheel.pieces.length===11&&wheel.pieces.every(o=>o.body&&a.objects.includes(o)))
  const after=a.score.total
  wheel.release()
  run(6)
  assert.ok(a.score.total-after<PRICE*BASE*.5,'it was paid for again')
  // The pieces come to rest on the ground, none of them sinks into it or flies off.
  assert.ok(wheel.pieces.every(o=>o.p.y>-.5&&o.p.y<9&&o.p.distanceTo(wheel.p)<60))
  assert.ok(events.every(e=>!e.p||Number.isFinite(e.p.x+e.p.y+e.p.z)))
})

test('with one frame gone it leans to that side',t=>{
  const {wheel,run,cut}=scene(t)
  cut.add('headB')
  run(1.2)
  assert.ok(wheel.loose&&wheel.roll.lean!==0)
  const sides=['headA','headB'].map(id=>{
    const roll=new Roll({radius:24.6,half:2.3,mass:118,p:vec(0,30,0)})
    const side=id==='headA'?1:-1
    roll.lean=.004*side;roll.rate=.02*side
    roll.step(dt,0)
    return Math.sign(roll.lean)
  })
  assert.ok(sides[0]===-sides[1])
})

test('a car under the rim goes flat, somebody in its way is caught, a mast goes over',t=>{
  const killed=[],people=[{p:vec(562,0,330)},{p:vec(552,0,330)}]
  people.kill=who=>{who.dead=true;killed.push(who)}
  const car=traffic({expanded:false}).find(c=>!c.speed&&c.kind==='car')
  car.p.set(562,car.p.y,300)
  car.q.copy(ID)
  const post={kind:'lantern',p:vec(558,2.3,322),q:ID.clone(),s:vec(.3,4.6,.3),mass:.1,parts:[]}
  const {a,run,cut,wheel}=scene(t,{cars:[car],props:[post],people})
  cut.add('headA').add('headB')
  run(18,()=>wheel.p.z<290)
  assert.ok(wheel.p.z<290)
  assert.ok(car.squeeze,'the car is not flat')
  assert.ok(killed.length===1&&killed[0]===people[0])
  assert.ok(post.active&&a.active.has(post))
})

test('the drop ride waits, climbs, falls and brakes',()=>{
  let top=0,fastest=0
  for(let s=0;s<40;s+=.05){
    const h=dropHeight(s),v=(dropHeight(s+.01)-h)/.01
    assert.ok(h>=-1e-6&&h<=36.01)
    top=Math.max(top,h)
    fastest=Math.min(fastest,v)
  }
  assert.ok(top>35.9&&fastest<-19&&fastest>-23,`${fastest.toFixed(1)} m/s`)
})

const coaster=city.rides?.coaster
test('the train runs the whole line and stops at the platform again',t=>{
  const {system,run}=scene(t,{rides:{coaster,defs:[...new Set(coaster.spans.map(s=>s.def))]}}),{train}=system
  let fastest=0,highest=0
  run(8)
  run(110,()=>{fastest=Math.max(fastest,train.v);highest=Math.max(highest,train.cars[0].p.y);return train.wait>0})
  assert.ok(train.wait>0&&!train.gone,'it does not come back')
  assert.ok(fastest>15&&fastest<24,`${fastest.toFixed(1)} m/s`)
  assert.ok(highest>23)
})

test('where a span is missing the train flies off, once',t=>{
  const {a,system,run,cut,count}=scene(t,{rides:{coaster,defs:[...new Set(coaster.spans.map(s=>s.def))]}}),{train}=system
  run(8)
  cut.add('span20')
  run(80,()=>train.gone)
  assert.ok(train.gone&&count('trainDerail')===1)
  const cars=[...a.rubble].filter(o=>o.ride)
  assert.ok(cars.length===4&&cars.every(o=>o.body.linvel().x**2+o.body.linvel().z**2>9),'they stand still')
  run(5)
  assert.equal(count('trainDerail'),1)
})

test('when the post of the carousel goes, its horses come loose once',t=>{
  const plan=city.rides.spinners.find(o=>o.kind==='carousel')
  const {a,system,run,cut,count}=scene(t,{rides:{spinners:[plan],defs:[plan.def]}}),[ride]=system.spinners
  run(3)
  assert.ok(!ride.gone&&ride.speed>0&&a.rubble.size===0)
  cut.add('column')
  run(1)
  const horses=[...a.rubble].filter(o=>o.ride)
  assert.ok(ride.gone&&horses.length===7,`${horses.length} horses`)
  run(3)
  assert.ok(count('steelBreak')===1&&horses.every(o=>o.p.y>0&&o.p.distanceTo(ride.p)<25))
})

// The finished district with everything that belongs to it.
function town(t,eye){
  let a=null
  const events=[],player={craft:null,eye,dir:vec(0,0,1)},input={origin:player.eye,dir:player.dir}
  a=new Arena('free',(kind,p,size,dir,obj)=>{events.push(kind);if(a?.listeners)hearSystems(a,kind,p,size,dir,obj)},false,{areas:['pier']})
  t.after(()=>a.dispose())
  createSystems(a,player)
  const run=(seconds,until=()=>false)=>{for(let i=0;i<Math.round(seconds/dt)&&!until();i++)a.step(dt,input)}
  const named=name=>a.structures.list.filter(s=>s.name===name),strike=m=>a.structures.strike(m,1000,m.p.clone(),vec(0,0,1))
  return {a,events,run,named,strike}
}
test('in the real city a broken leg drops the wheel on its side, and it rolls over what is in its way',t=>{
  const {a,events,run,named,strike}=town(t,vec(600,1.7,352)),{wheel}=a.rides,step=a.rides.step.bind(a.rides)
  let spent=0,steps=0
  a.rides.step=x=>{const from=performance.now();step(x);spent+=performance.now()-from;steps++}
  const cost=()=>{const ms=spent/steps;spent=steps=0;return ms}
  run(2)
  const quiet=cost()
  assert.ok(!wheel.loose,'it falls without a reason')
  strike(named('Wheel frames')[0].ids.get('legB1'))
  run(1.2)
  assert.ok(wheel.loose&&wheel.roll.lean>0,'it does not lean to the broken frame')
  // Something heavy in its way, to see that nothing real stops it or throws.
  const stand=a.objects.filter(o=>!o.active&&o.p.x>554&&o.p.x<566&&o.p.z<370&&o.p.z>300).length
  cost()
  run(9)
  const rolling=cost()
  t.diagnostic(`rides: ${quiet.toFixed(3)} ms a step while it turns, ${rolling.toFixed(3)} ms while it rolls; ${stand} things in its way`)
  assert.ok(wheel.p.z<340,`only at ${wheel.p.z.toFixed(0)}`)
  assert.ok(wheel.tubs.some(o=>!o.on)&&events.includes('notice'))
  assert.ok(quiet<.5&&rolling<4)
})

test('in the real city a lost trestle throws the train off, and a stand comes down where its frame is gone',t=>{
  const {a,events,run,named,strike}=town(t,vec(712,1.7,330)),{train}=a.rides
  const {spans}=a.city.rides.coaster,line=named('Wild Heron').find(s=>s.ids.has('bent17')),stand=named('Stadium stand')[2]
  const up=(s,ids)=>ids.map(id=>s.ids.get(id).standing)
  run(.5)
  strike(line.ids.get('bent17'))
  strike(stand.ids.get('frame5'))
  run(1.2)
  assert.ok(!line.ids.get('span17').standing&&!train.gone)
  // The train comes out of the first valley and climbs towards the gap.
  Object.assign(train,{at:spans[13].to,v:18,wait:0})
  run(8,()=>train.gone)
  assert.ok(train.gone,'it runs over the gap')
  const cars=[...a.rubble].filter(o=>o.ride),high=Math.max(...cars.map(o=>o.p.y))
  assert.ok(cars.length===4&&high>6,`${cars.length} cars, ${high.toFixed(1)} m up`)
  run(7)
  const pose=o=>`${[o.p.x,o.p.y,o.p.z].map(v=>v.toFixed(1)).join('/')} at ${Math.hypot(...Object.values(o.body?.linvel()??{x:0,y:0,z:0})).toFixed(1)} m/s`
  t.diagnostic(`the train leaves the track ${high.toFixed(1)} m up; after 7 s: ${cars.map(pose).join(', ')}`)
  assert.ok(cars.filter(o=>o.p.y<4).length>=3,'most of it is not on the ground')
  assert.equal(events.filter(e=>e==='trainDerail').length,1)
  // Only the two bays on the lost frame go, with their roofs.
  assert.deepEqual(up(stand,['deck4','deck5','roof4','roof5']),[false,false,false,false])
  assert.deepEqual(up(stand,['deck0','deck1','deck2','frame1','frame2']),[true,true,true,true,true])
  // They come down for all to see, and do not lie across the gap in one piece.
  const pieces=[...new Set([...a.active,...a.rubble,...a.structures.wrecks])].filter(o=>o.members?.some(m=>/^deck[45]/.test(m.id)))
  const sum=f=>pieces.reduce((n,o)=>n+f(o),0),mean=sum(o=>o.mass*o.p.y)/sum(o=>o.mass)
  t.diagnostic(`${pieces.length} pieces of the two decks, ${mean.toFixed(1)} m up on average`)
  assert.ok(pieces.length>=2&&mean<4.5,'the stand looks as if nothing had happened')
})

test('a house in its way loses its front, slows the wheel and is not run over whole',t=>{
  const {a,events,run}=town(t,vec(600,1.7,340)),{wheel}=a.rides,house=a.city.towers.find(b=>b.name==='PEARL BALLROOM')
  const standing=()=>house.rows.reduce((n,row)=>n+row.tiles.filter(o=>o.alive).length,0)
  run(.3)
  const before=standing()
  wheel.release(0)
  run(4,()=>wheel.roll.phase==='roll')
  const {roll}=wheel
  assert.equal(roll.phase,'roll')
  // Straight at its front from the avenue, as fast as after a hundred metres.
  roll.foot.set(568,0,305)
  Object.assign(roll,{heading:Math.PI/2,speed:11,lean:.004,rate:0})
  events.length=0
  run(4)
  const after=standing(),left=roll.speed
  assert.ok(before-after>=3,`only ${before-after} bays`)
  assert.ok(left<9,`still ${left.toFixed(1)} m/s`)
  assert.ok(events.includes('impact'))
  run(40,()=>wheel.state==='wreck'||roll.phase==='rest')
  t.diagnostic(`${before-after} of ${before} bays broken, ${left.toFixed(1)} m/s left, then ${wheel.state} (${roll.phase}) with ${standing()} bays standing`)
  assert.ok(wheel.state==='wreck'||roll.phase==='rest','it never comes to an end')
  assert.ok(standing()>0&&Number.isFinite(wheel.p.x+wheel.p.y+wheel.p.z))
})
