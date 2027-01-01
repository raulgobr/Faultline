import test from 'node:test'
import assert from 'node:assert/strict'
import {quat,vec} from '../src/game/common.js'
import {blast} from './helpers/meltdown.js'
import {REACH,SPEED} from '../src/game/reactor.js'
import {blame} from '../src/game/score.js'
import {middleOf,tip,wipe} from '../src/game/reactor-things.js'

const away=(p,o)=>Math.hypot(o.x-p.x,o.z-p.z)

test('everything on Dynamo Flats goes with the shock wave, the nearest first, and nothing beyond its reach',async t=>{
  const {a,reactor,run,boom}=await blast(t,vec(330,40,-330))
  const {p}=reactor,houses=a.city.towers.filter(b=>b.area==='power'),steel=a.structures.list.filter(s=>s.area==='power')
  const outside=a.city.towers.filter(b=>away(reactor.cooling.domes[0].p,b)>REACH+60).map(b=>[b,b.rows.length]),gone=new Map()
  boom()
  assert.equal(reactor.state,'blast')
  assert.ok(houses.some(b=>b.rows.length>0))
  let changed=0,most=0
  run(9,()=>{
    let now=0
    for(const b of houses)if(!b.rows.length&&!gone.has(b)){gone.set(b,reactor.front);now++}
    for(const s of steel)if(!gone.has(s)&&!s.members.some(m=>m.standing))gone.set(s,reactor.front)
    changed+=now
    most=Math.max(most,now)
  })
  assert.deepEqual([...houses,...steel].filter(o=>!gone.has(o)).map(o=>(o.def?.key??o.name)+' '+away(p,o.members?middleOf(o):o).toFixed()),[])
  assert.equal(most,1,'houses razed in one step')
  assert.equal(changed,houses.length)
  for(const [o,front] of gone){
    const d=away(p,o.members?middleOf(o):o)-(o.rows?Math.max(o.w,o.d):0)
    assert.ok(front>=d-1,(o.name??'house')+' went at '+front.toFixed()+' m, but stands '+d.toFixed()+' m away')
    assert.ok(front<d+260,'the ruin does not wait')
  }
  assert.ok(outside.length>20&&outside.every(([b,n])=>b.rows.length===n),'houses outside its reach stand')
  assert.ok(a.craters.heightAt(p.x,p.z)<-4,'a pit under the core')
  assert.ok(a.craters.heightAt(p.x+20,p.z)<-1.5)
  assert.equal(reactor.state,'after')
})

test('nothing stands on Dynamo Flats afterwards, out to its farthest corner, and burnt cars lie about',async t=>{
  // From the street between the station and the Lantern Quarter, inside of a tank.
  const obj={kind:'tank',p:vec(560,2,-180),q:quat(),s:vec(4,3,7)},craft={obj,hp:900,maxHp:900,v:vec()}
  const {a,reactor,run,boom}=await blast(t,vec(560,2,-180),{craft}),flats=o=>o.p.x>464&&o.p.x<804&&o.p.z>-538&&o.p.z<-176
  const things=a.objects.filter(o=>o.p&&!o.vehicle&&flats(o)),far=things.filter(o=>away(reactor.cooling.domes[0].p,o.p)>215),cars=a.cars.filter(c=>flats(c))
  assert.ok(far.length>20,'things beyond 215 m '+far.length)
  boom()
  run(9)
  assert.deepEqual(a.objects.filter(o=>o.p&&!o.vehicle&&!o.rubble&&!o.active&&flats(o)&&['lamp','tree','fence','hut','cask','bench','sign'].includes(o.kind)).map(o=>o.kind),[])
  assert.ok(things.filter(o=>!o.active&&!o.rubble&&a.objects.includes(o)).length<3)
  const left=a.cars.filter(c=>flats(c)),burnt=left.filter(c=>c.wrecked)
  assert.ok(!cars.length||burnt.length>0,'burnt cars '+burnt.length+' of '+cars.length)
  assert.ok(left.every(c=>c.wrecked||c.active),'no car drives on there')
  assert.equal(burnt.filter(c=>c.occupied).length,0,'drivers left in burnt cars')
  for(const c of burnt)assert.ok(a.craters.heightAt(c.p.x,c.p.z)<c.p.y+.6,'it lies on the ground')
})

test('no step has more to do than its share, and only so many things fly',async t=>{
  const {a,reactor,run,boom}=await blast(t,vec(330,40,-330))
  boom()
  const times=[]
  const step=reactor.step.bind(reactor)
  reactor.step=dt=>{const from=performance.now();step(dt);times.push(performance.now()-from)}
  let rubble=0,loose=0
  run(6,()=>{rubble=Math.max(rubble,a.rubble.size);loose=Math.max(loose,reactor.rest.awake)})
  times.sort((x,y)=>x-y)
  t.diagnostic('ms of the wave: median '+times[times.length>>1].toFixed(1)+', 95% '+times[Math.floor(times.length*.95)].toFixed(1)+', most '+times.at(-1).toFixed(1))
  assert.ok(times[Math.floor(times.length*.9)]<16)
  assert.ok(rubble<=200,'rubble '+rubble)
  assert.ok(loose>20&&loose<=220,'bodies in motion '+loose)
  assert.ok(reactor.front>=REACH&&reactor.front<REACH+SPEED*2.5,'done at '+reactor.front.toFixed())
})

test('the city stays dark, and the score has one row for it',async t=>{
  const {a,reactor,run,boom,heard}=await blast(t,vec(330,40,-330))
  boom()
  run(2)
  assert.equal(a.power.lit(20,20),false)
  assert.equal(a.power.lit(620,60),false)
  a.time+=4000
  a.power.step()
  assert.equal(a.power.lit(20,20),false)
  assert.equal(a.score.counts.reactor,1)
  assert.ok(a.score.total>=25000)
  // A run ends with it, so nobody else is called.
  assert.equal(a.response.level,2)
  assert.equal(heard.filter(k=>k==='reactorBlast').length,1)
  assert.ok(!reactor.arena.plant.live)
})

test('a core that a flood has melted counts for nobody',async t=>{
  const {a,reactor,run}=await blast(t,vec(330,40,-330))
  reactor.lose(null,true)
  run(.2)
  reactor.left=.01
  run(9)
  assert.equal(reactor.state,'after')
  assert.deepEqual(Object.entries(a.score.counts).filter(([,n])=>n>0),[])
  assert.equal(a.score.total,0)
  assert.equal(a.response.level,2)
  reactor.zone.age=300
  assert.equal(reactor.upsets,true,'five minutes later, and the player has done nothing')
  a.award(vec(),60)
  assert.equal(reactor.upsets,false,'from now on the player has a part in the unrest')
})

test('the track beside a span that such a blast has taken away falls for nobody',async t=>{
  for(const unpaid of [true,false])for(const take of [wipe,tip]){
    const {a,reactor,run}=await blast(t,vec(330,40,-330),{areas:['power','rail']})
    run(.2)
    reactor.lose(null,unpaid)
    const spans=a.structures.list.filter(s=>s.name==='viaduct')
    assert.ok(spans.length>3)
    reactor.wave.close=()=>true
    assert.ok(blame(a,true,()=>take(reactor.wave,spans[2]))!==false)
    run(2)
    assert.equal(a.score.total>0,!unpaid,take.name+': '+(unpaid?'nobody':'the player')+' did it, points: '+a.score.total)
  }
})

test('close by the armor goes down to a tenth and no farther, and it does not come back there',async t=>{
  const {a,reactor,player,run,boom}=await blast(t,vec(570,30,-300))
  boom()
  const from=player.eye.clone()
  run(2)
  assert.equal(a.response.hp,10)
  assert.ok(player.eye.distanceTo(from)>8,'thrown '+player.eye.distanceTo(from).toFixed(1)+' m')
  run(6)
  assert.equal(reactor.state,'after')
  player.eye.copy(reactor.p).add(vec(0,3,80))
  run(.5)
  assert.ok(reactor.radiation>.8)
  a.response.hp=60
  run(.1)
  assert.equal(a.response.hp,10)
  assert.match(reactor.hud().text,/mSv/)
  assert.ok(reactor.closed(vec(560,0,-400))&&!reactor.closed(vec(200,0,-200)))
})

test('a tank keeps it out, but its controls are dead for two seconds',async t=>{
  const body={isDynamic:()=>false},craft={obj:{kind:'tank',body,p:vec(570,1.4,-250),q:quat(),s:vec(3.6,2.4,7)},hp:240,maxHp:240,handler:{},v:vec()}
  const {a,run,boom}=await blast(t,vec(570,3,-250),{craft})
  boom()
  run(1.6)
  assert.equal(a.response.hp,100)
  assert.equal(craft.hp,240)
  assert.ok(craft.numb>a.time&&craft.numb<=a.time+2)
})

test('a new city knows nothing of it',async t=>{
  const {a,reactor,run,boom}=await blast(t,vec(330,40,-330))
  boom()
  run(1)
  a.response=null
  a.dispose()
  assert.equal(a.reactor,null)
  assert.ok(reactor.arena===null&&reactor.wave===null&&reactor.zone===null)
  const next=await blast(t,vec(330,40,-330))
  next.run(.5)
  assert.equal(next.reactor.state,'running')
  assert.equal(next.reactor.heat,0)
  assert.ok(next.a.power.lit(20,20))
  assert.ok(next.a.city.towers.filter(b=>b.area==='power').every(b=>b.rows.length>0))
})
