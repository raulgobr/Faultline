import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Craters} from '../src/game/craters.js'
import {Score} from '../src/game/score.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {TrafficGrid,traffic} from '../src/game/traffic.js'
import {createPower} from '../src/game/power.js'
import {ODDS,createUtilities} from '../src/game/utilities.js'
import {PipeNet,SHAFT} from '../src/game/utilities-net.js'
import {JETS} from '../src/game/utilities-water.js'
import {COVERS,FLAMES} from '../src/game/utilities-gas.js'
import {AREAS} from '../src/game/world.js'
import {H,MAT,PITCH,part,rot,seeded,vec} from '../src/game/common.js'
import {createBlaze} from '../src/game/blaze.js'
import {makeTower} from '../src/game/district.js'

await Physics.ready()

const box=(kind,x,z,s,mass,color=0x888888)=>({kind,p:vec(x,.22+s.y*.5,z),q:rot(0,0),s,mass,parts:[part(0,0,0,s.x,s.y,s.z,color,MAT.METAL)]})
const hydrant=(x,z)=>box('hydrant',x,z,vec(.43,.88,.43),.078)
const cabinet=(x,z)=>box('cabinet',x,z,vec(.52,1.45,.87),.17)
// An empty street with whatever a test puts there, and one car out of the traffic.
function scene(t,{props=[],towers=[],kinds=['car']}={}){
  const city={props,towers,fixed:[],parks:[],bridges:[],structures:[],expanded:false}
  const events=[],cars=[]
  const a=Object.assign(Object.create(Arena.prototype),{
    physics:new Physics(),city,cars,objects:[],score:new Score(),areas:[],
    emit:(kind,p,size,dir,obj)=>{
      events.push({kind,at:a.time,p:p?.clone?.(),size,obj})
      for(const s of a.systems??[])s.event?.(kind,p,size,dir,obj)
    },time:0,random:()=>.5,
    trafficGrid:new TrafficGrid(car=>a.activate(car)),active:new Set(),rubble:new Set(),changed:new Set(),ruinOwners:new Set(),settling:new Set(),
    strikes:[],projectiles:[],wells:[],meteors:[],lamps:[],bridges:[],ruins:[],falling:[],cooldowns:Array(8).fill(0),heat:0,overheat:0,cutDelay:0,
    unitImpacts:new WeakMap(),revision:0,ruinRevision:0,salvos:0,held:null,beam:null
  })
  t.after(()=>a.dispose())
  const all=traffic({props:[],towers:[],fixed:[],parks:[],bridges:[],expanded:false})
  for(const kind of kinds)cars.push(all.find(c=>c.kind===kind&&!cars.includes(c)))
  a.craters=new Craters(a)
  a.objects.push(...props,...cars)
  a.setupColliders()
  a.systems=[]
  a.power=createPower(a);a.systems.push(a.power)
  const u=a.utilities=createUtilities(a);a.systems.push(u)
  const input={origin:vec(0,60,0),dir:vec(0,1,0)}
  const run=(seconds,each)=>{for(let i=0;i<Math.round(seconds/dt);i++){a.step(dt,input);each?.()}}
  // Only the pipes: the rest of the city stands still.
  const flow=(seconds,each)=>{for(let i=0;i<Math.round(seconds/dt);i++){a.time+=dt;u.step(dt);each?.()}}
  const count=kind=>events.filter(e=>e.kind===kind).length
  const place=(car,x,z,v=vec())=>{
    a.activate(car)
    car.body.setTranslation(vec(x,car.s.y*.5+.05,z),true)
    car.body.setRotation(rot(0,0),true)
    car.body.setLinvel(v,true)
    car.body.setAngvel(vec(),true)
  }
  return {a,u,events,count,run,flow,cars,place,first:kind=>events.find(e=>e.kind===kind)}
}
const dig=(a,x,z,size)=>{
  const p=vec(x,0,z),bowl=a.craters.hit(p,size)
  assert.ok(bowl,'no crater')
  a.excavate(bowl,p)
  return bowl
}

test('gas and water run under every street of the city and nowhere else',()=>{
  const net=new PipeNet(AREAS)
  assert.equal(net.near('gas',28,28,10),null,'a gas line under the middle of a block')
  const gas=net.near('gas',0,20,10),water=net.near('water',0,20,10)
  assert.ok(gas.axis===0&&Math.abs(gas.x+1.8)<1e-9&&gas.z===20)
  assert.ok(water.x>1,'both pipes lie on one side')
  assert.equal(net.near('gas',0,-300,10),null,'a gas line in the channel')
  assert.ok(net.near('gas',56,-560,10),'none on Northbank')
  for(const {id,streets} of AREAS){
    const [axis,line,from]=streets[0],along=(from+.5)*PITCH
    const hit=axis?net.near('gas',along,line*PITCH,3):net.near('gas',line*PITCH,along,3)
    assert.ok(hit&&hit.axis===axis&&hit.line===line,`no gas line in ${id}`)
  }
  assert.equal(new PipeNet([]).near('gas',616,-476,8),null,'pipes of a district that is not there')
})

test('the shafts of a gas line keep step and end with the street',()=>{
  const net=new PipeNet([]),from=net.near('gas',0,100,5),row=net.shafts(from,1,6)
  assert.equal(row.length,6)
  for(let i=1;i<6;i++)assert.ok(Math.abs(row[i].z-row[i-1].z-SHAFT)<1e-6&&row[i].x===row[0].x)
  assert.ok(row[0].z>100&&row[0].z<100+1.5*SHAFT)
  // The street shows its cover 7.3 m past the middle of a stretch.
  assert.ok(row.concat(net.shafts(from,-1,6)).some(p=>Math.abs(p.z-(84+7.3))<1e-6),'none of them is the cover in the street')
  const quay=net.near('gas',0,215,5)
  assert.ok(net.shafts(quay,1,6).length<2,'the line runs out into the harbour')
})

test('a hydrant that is blown off sends up water for a minute or two',t=>{
  const s=scene(t,{props:[hydrant(8,20)]}),[o]=s.a.city.props
  s.a.blast(vec(9.5,1,20),4)
  assert.ok(o.active,'the blast left it standing')
  assert.equal(s.u.jets.length,1)
  assert.equal(s.count('hydrantBurst'),1)
  s.flow(3)
  const [jet]=s.u.jets
  assert.ok(jet.height>=9&&jet.height<=12.4,`the column is ${jet.height.toFixed(1)} m high`)
  assert.ok(Math.abs(jet.p.x-8)<.3&&Math.abs(jet.p.z-20)<.3,'the water does not come out of the stump')
  assert.ok(jet.gutter.long>2&&Math.abs(jet.gutter.x-7.05)<1e-6,'no water in the gutter')
  s.flow(62)
  assert.equal(s.u.jets.length,1,'over within a minute')
  s.flow(60)
  assert.equal(s.u.jets.length,0,'runs for more than two minutes')
  // Kicking the loose hydrant around later opens nothing new.
  o.active=false
  s.a.activate(o)
  assert.equal(s.count('hydrantBurst'),1)
})

test('a car that drives over a hydrant shears it off',t=>{
  const s=scene(t,{props:[hydrant(8,20)]}),[car]=s.cars
  s.place(car,8,27,vec(0,0,-13))
  s.run(1.2)
  assert.equal(s.u.jets.length,1)
})

test('the water lifts a small car a little and leaves a tanker on the ground',t=>{
  const s=scene(t,{props:[],kinds:['car','tanker']}),[car,tanker]=s.cars
  s.place(car,8,20)
  s.place(tanker,8,70)
  s.run(1)
  const low=car.p.y,still=tanker.p.y
  s.u.water.burst(vec(8,0,20.5),60)
  s.u.water.burst(vec(8,0,71),60)
  let high=low,tall=still,up=1
  s.run(6,()=>{high=Math.max(high,car.p.y);tall=Math.max(tall,tanker.p.y);up=Math.min(up,vec(0,1,0).applyQuaternion(car.q).y)})
  assert.ok(high-low>.12,`rose by ${(high-low).toFixed(2)} m`)
  assert.ok(high-low<1.4,`flew ${(high-low).toFixed(2)} m high`)
  assert.ok(up>.5,'the car was turned over')
  assert.ok(tall-still<.08,'a tanker of 13 tonnes was lifted')
  const jet=s.u.jets[0]
  assert.ok(jet.top<jet.p.y+3,'the column goes through the car')
})

test('a jet puts out the fires around it and no others',t=>{
  const s=scene(t)
  const near={p:vec(12,.4,20),life:7},far={p:vec(30,.4,20),life:7}
  s.a.fx={fires:[near,far]}
  s.u.water.burst(vec(8,0,20))
  s.flow(5)
  s.a.fx=null
  assert.ok(near.life<=0,'the fire four metres away still burns')
  assert.equal(far.life,7)
})

test('the rain of a jet gets into the burning rooms next to it, as high as it is thrown',t=>{
  const s=scene(t),b=makeTower(28,28,4,4,12,1,seeded(10),12),quiet=()=>{}
  b.floorsAtStart=12
  const blaze=createBlaze({time:0,city:{towers:[b]},score:new Score(),emit:quiet,wound:quiet})
  const bay=f=>vec(b.x+b.dx*.5,b.base+(f+.5)*H,b.z+b.d*.5),fire=blaze.ignite(b,bay(0),1)
  blaze.ignite(b,bay(9),1)
  const storeys=()=>Array.from(fire.live.subarray(0,fire.count),n=>n/fire.N|0).sort()
  assert.deepEqual(storeys(),[0,9])
  s.a.blaze=blaze
  s.u.water.burst(vec(b.x,0,b.z+b.d*.5+4))
  s.flow(5)
  s.a.blaze=null
  assert.deepEqual(storeys(),[9])
})

test('no more than twelve hydrants run at once, with less pressure each',t=>{
  const s=scene(t)
  s.u.water.burst(vec(8,0,20))
  s.flow(4)
  const alone=s.u.jets[0].height
  for(let i=0;i<JETS+3;i++)s.u.water.burst(vec(8,0,-200+i*20))
  s.flow(5)
  assert.equal(s.u.jets.length,JETS)
  const most=Math.max(...s.u.jets.map(j=>j.height))
  assert.ok(most<alone*.95&&most>alone*.5,`${alone.toFixed(1)} m alone, ${most.toFixed(1)} m with ${JETS}`)
})

test('a deep crater in a street fills with water from the main, a shallow one stays dry',t=>{
  const s=scene(t)
  dig(s.a,2.5,30,6)
  assert.equal(s.u.pools.length,0,'the main is hit at '+s.a.craters.heightAt(2.5,30))
  dig(s.a,2.5,-80,20)
  const [pool]=s.u.pools,floor=s.a.craters.heightAt(2.5,-80)
  assert.ok(pool&&floor<-1.5)
  assert.equal(s.count('hydrantBurst'),1)
  s.flow(5)
  const early=pool.level
  assert.ok(early>floor&&early<-.4,'full at once')
  s.flow(60)
  assert.ok(pool.level>early&&pool.level<-.1&&pool.level>-.4,`the water stands at ${pool.level.toFixed(2)} m`)
  assert.ok(s.u.depthAt(2.5,-80)>1&&s.u.depthAt(40,-80)===0)
  // A second hit makes the hole wider and does not open a second main.
  dig(s.a,4,-78,20)
  assert.equal(s.u.pools.length,1)
})

test('gas hisses until a spark lights it, and burns for about a minute',t=>{
  const s=scene(t),leak=s.u.gas.open(s.u.net.near('gas',0,20,5),{spark:3})
  assert.equal(s.count('gasJet'),1)
  s.flow(2.5)
  assert.ok(!leak.lit&&s.u.flames===0)
  s.flow(1)
  assert.ok(leak.lit&&s.u.flames===1&&s.count('gasBurst')===1)
  // The loudspeakers hear the same jet again, as high as its flame.
  const flame=s.events.filter(e=>e.kind==='gasJet')[1]
  assert.ok(flame.obj===leak&&flame.size>=5&&flame.size<=8.2,`a flame of ${flame.size.toFixed(1)} m`)
  s.flow(40)
  assert.ok(leak.lit&&!leak.out,'burnt out too early')
  s.flow(40)
  assert.ok(leak.out&&s.u.leaks.length===0&&s.u.flames===0,'burns for ever')
})

test('a fire close by lights a leak, one far away does not',t=>{
  const s=scene(t),leak=s.u.gas.open(s.u.net.near('gas',0,20,5),{spark:Infinity})
  s.a.emit('fire',vec(60,0,20),2)
  s.a.emit('pierce',vec(8,0,20),1)
  s.flow(1)
  assert.ok(!leak.lit)
  s.a.emit('fire',vec(5,0,22),2)
  s.flow(.5)
  assert.ok(leak.lit)
  for(let i=0;i<9;i++)s.u.gas.open(s.u.net.near('gas',56,-200+i*30,5),{spark:.1})
  s.flow(1)
  assert.ok(s.u.flames<=FLAMES,`${s.u.flames} flames`)
})

test('the fire runs along the line and lifts one cover every half second',t=>{
  const s=scene(t,{kinds:['car','car']}),[near,far]=s.cars,{gas,net}=s.u
  const leak=gas.open(net.near('gas',0,-150,5),{spark:.2,runs:true})
  const row=net.shafts(leak.pipe,1,COVERS)
  // One car stands by the third shaft, on whichever side the fire takes.
  s.place(near,1.4,row[2].z)
  s.place(far,1.4,net.shafts(leak.pipe,-1,COVERS)[2].z)
  s.run(.4)
  assert.ok(gas.chain,'the fire stays where it is')
  const chain=gas.chain,most=[near.p.y,far.p.y]
  assert.ok(chain.shafts.length>=5&&chain.shafts.length<=COVERS)
  assert.equal(gas.run(leak)===gas.chain,true)
  s.run(5,()=>{most[0]=Math.max(most[0],near.p.y);most[1]=Math.max(most[1],far.p.y)})
  const bursts=s.events.filter(e=>e.kind==='gasBurst').slice(1)
  assert.equal(bursts.length,gas.chain===null?bursts.length:-1,'it never ends')
  assert.ok(bursts.length>=5&&bursts.length<=COVERS,`${bursts.length} covers`)
  for(let i=1;i<bursts.length;i++)assert.ok(Math.abs(bursts[i].at-bursts[i-1].at-.5)<.04)
  assert.equal(s.count('excavate'),bursts.length)
  assert.ok(s.a.objects.filter(o=>o.rubble&&o.mass<.09).length>=5,'no cover flew')
  assert.ok(Math.max(...most)>1.6,`the car rose to ${Math.max(...most).toFixed(1)} m`)
  assert.equal(s.count('blast'),0)
})

test('five minutes of rampage break the gas line two or three times, at any pace',t=>{
  const s=scene(t),pipe=s.u.net.near('gas',0,20,5),blows=every=>{
    const from=s.a.time
    let leaks=0,next=0
    while(s.a.time-from<300){
      s.a.time+=.1
      s.u.gas.leaks.length=0
      if((next-=.1)>0)continue
      next=every
      if(s.u.rupture(pipe,ODDS.crater,0))leaks++
    }
    return leaks
  }
  // The mean of some runs: a single one is up to the dice.
  for(const every of [1,4]){
    let sum=0
    for(let i=0;i<8;i++)sum+=blows(every)
    assert.ok(sum/8>=1.7&&sum/8<=3.8,`${sum/8} leaks with a blow every ${every} s`)
  }
})

test('an earthquake breaks a few lines, one after the other',t=>{
  const s=scene(t)
  s.a.emit('quakeStart',vec(0,0,0),1)
  const leaks=()=>s.events.filter(e=>e.kind==='gasJet'&&e.size===1).length
  s.flow(1)
  assert.equal(leaks(),0,'all of it at the first moment')
  s.flow(34)
  assert.ok(leaks()>=1&&leaks()<=7,`${leaks()} leaks`)
  // An aftershock tries fewer places.
  s.u.shaken.length=0
  s.a.emit('quakeStart',vec(0,0,0),1,null,{echo:true})
  assert.ok(s.u.shaken.length<=3)
})

test('a street cabinet takes its block with it, and so does a crater over its cable',t=>{
  const x=20.2,s=scene(t,{props:[cabinet(PITCH/2+x,30),cabinet(-PITCH/2-x,-90)]}),{a}=s
  assert.ok(a.power.lit(28,28)&&a.power.lit(-28,-84))
  a.activate(a.city.props[0])
  assert.ok(!a.power.lit(28,28),'the block still has light')
  assert.ok(a.power.lit(-28,28))
  assert.equal(s.first('transformerBlow').size,1)
  dig(a,-PITCH+4,-70,20)
  assert.ok(!a.power.lit(-28,-84),'the cable is whole')
  assert.ok(!a.city.props[1].active,'the crater took the cabinet itself')
  assert.equal(s.count('transformerBlow'),2)
  assert.equal(s.count('powerDown'),2)
})

test('pipes that are whole cost nothing',t=>{
  const s=scene(t,{props:[hydrant(8,20)]})
  assert.ok(!s.u.water.busy&&!s.u.gas.busy)
  s.u.water.step=s.u.gas.step=()=>assert.fail('there is nothing to do')
  s.flow(1)
})
