import test from 'node:test'
import assert from 'node:assert/strict'
import {bossRun} from './helpers/boss.js'
import {blast} from './helpers/meltdown.js'
import {vec} from '../src/game/common.js'
import {LAST_ACT} from '../src/game/districts-list.js'
import {createEnding} from '../src/game/ending.js'
import {Score} from '../src/game/score.js'
import {breakTile} from '../src/game/structure.js'

// The end of a run without a city around it: Goliath, the core and the haul are only what
// the ending asks of them.
function city(mode='free'){
  const heard=[],score=new Score(mode),near=vec()
  const boss={alive:false,state:'away',doom:Infinity,calls:0,refuse:0,summon(){
    if(this.refuse-->0)return false
    this.calls++
    this.alive=true
    return true
  }}
  const haul={worth:100,safe:50,last:null,factors:[],finish(factor){this.factors.push(factor);this.safe=(this.safe+this.worth)*factor}}
  const arena={time:5,score,boss,haul,reactor:{state:'running'},districts:{down:0},response:{lastHurt:-9,dispatch:0,advance:0},
    emit:(kind,p,size,dir,obj)=>heard.push({kind,...obj})}
  const ending=arena.ending=createEnding(arena,{eye:vec()})
  return {arena,ending,boss,haul,score,said:()=>heard.filter(h=>h.kind==='notice').map(h=>h.text),heard,
    down(n){arena.districts.down=n;ending.event('districtDown',near,1)},
    fall(){boss.alive=false;boss.state='falling';ending.event('bossFall',near,1)},
    run(seconds){for(let i=Math.round(seconds*20);i>0;i--){if(score.ended)return;arena.time+=.05;ending.step()}}}
}

test('the ninth fallen district calls Goliath once, with one message, and never in the sandbox',()=>{
  const {ending,boss,down,run,said}=city()
  down(LAST_ACT-1)
  run(10)
  assert.equal(ending.state,'city')
  boss.refuse=2
  down(LAST_ACT)
  assert.equal(ending.state,'act')
  run(3)
  assert.equal(said().length,0)
  run(30)
  down(LAST_ACT+1)
  run(30)
  assert.equal(boss.calls,1)
  assert.deepEqual(said(),['The city has nothing else left'])
  const free=city('sandbox')
  free.down(LAST_ACT)
  free.run(20)
  free.fall()
  free.run(20)
  assert.equal(free.boss.calls+free.said().length,0)
  assert.equal(free.score.ended,false)
})

test('his fall doubles the haul, and the page opens once he has burnt out',()=>{
  const {arena,ending,boss,haul,score,down,fall,run,said,heard}=city()
  down(LAST_ACT)
  run(6)
  fall()
  run(.2)
  assert.equal(ending.state,'over')
  assert.deepEqual(haul.factors,[2])
  assert.deepEqual(Object.keys(ending.result).sort(),['army','best','bridges','buildings','chain','city','districts','factor','floors','how','out','points','seconds'])
  const {how,points,best,districts}=ending.result
  assert.deepEqual({how,points,best,districts},{how:'goliath',points:300,best:200,districts:LAST_ACT})
  // Nobody is stopped or sent any more, and nothing is said.
  assert.ok(arena.time-arena.response.lastHurt<.2)
  assert.equal(arena.response.dispatch,Infinity)
  const words=said().length
  arena.emit('notice',vec(),1,null,{text:'Roads are cut'})
  arena.emit('blast',vec(),9)
  assert.equal(said().length,words)
  assert.ok(heard.some(h=>h.kind==='blast'))
  run(9)
  assert.equal(score.ended,false)
  boss.state='wreck'
  run(.5)
  assert.equal(score.ended,false)
  run(1.5)
  assert.equal(score.ended,true)
})

test('two ends at once count three times, one alone twice',()=>{
  // The core counts down when he falls.
  const first=city()
  first.arena.reactor.state='critical'
  first.fall()
  first.run(20)
  assert.equal(first.ending.result,null)
  first.ending.event('reactorBlast',vec(),1)
  first.run(.2)
  assert.deepEqual([first.ending.result.how,first.ending.factor,...first.haul.factors],['both',3,3])
  // The blast is on its way to him.
  const second=city()
  Object.assign(second.boss,{alive:true,state:'hunt',doom:300})
  second.ending.event('reactorBlast',vec(),1)
  second.run(1.5)
  assert.equal(second.ending.result,null)
  second.fall()
  second.run(.2)
  assert.equal(second.ending.result.factor,3)
  // He is far away.
  const third=city()
  Object.assign(third.boss,{alive:true,state:'hunt'})
  third.ending.event('reactorBlast',vec(),1)
  third.run(.2)
  assert.deepEqual([third.ending.result.how,...third.haul.factors],['reactor',2])
})

test('a tower that comes down on Goliath is one blow of a third and breaks a knee',t=>{
  const run=bossRun(t,{x:200,z:0}),{arena,boss,heard}=run,[b]=arena.city.towers,row=b.rows[0]
  run.ashore(b.x-28,b.z)
  // The side towards him is gone.
  const tiles=row.tiles.filter(tile=>tile.i<b.nx*.6&&breakTile(row,tile))
  arena.wound(b,tiles,tiles[0].p.clone(),'cut')
  run.step(10)
  const lost=(boss.maxHp-boss.hp)/boss.maxHp
  assert.ok(lost>.33&&lost<.42,'he lost '+lost)
  assert.equal(boss.broken,1)
  assert.equal(heard('bossKnee').length,1)
  const news=heard('notice').map(e=>e.obj).filter(n=>/hit him/.test(n.text))
  assert.deepEqual(news.map(n=>[n.text,n.sub]),[['The tower hit him','Two more like that']])
})

test('a dark city without its two diesel engines blows up the reactor and ends the run',async t=>{
  const {a,reactor,run}=await blast(t,vec(700,60,-430),{ends:true}),{diesels}=reactor.cooling,said=[],{emit}=a
  a.emit=(kind,p,size,dir,obj)=>{
    if(kind==='notice')said.push(obj.text)
    emit(kind,p,size,dir,obj)
  }
  const wait=seconds=>{for(let i=0;i<seconds*4;i++){a.time+=.25;reactor.step(.25)}}
  const stop=({s})=>{for(const m of s.members)if(m.standing)a.structures.dismount(m)}
  const named=()=>{let n=0;reactor.marks((p,text)=>{n+=/^Diesel engine/.test(text)});return n}
  a.power.cut(0,0,Infinity,Infinity)
  wait(30)
  assert.equal(reactor.state,'running')
  assert.equal(named(),2)
  stop(diesels[0])
  wait(1)
  assert.equal(named(),1)
  stop(diesels[1])
  wait(40)
  assert.equal(reactor.state,'critical')
  assert.deepEqual(said.slice(0,4),['The reactor runs on two diesel engines','One diesel engine keeps the core cool',
    'Nothing cools the core any more','MELTDOWN IN 25 SECONDS'])
  reactor.left=.01
  run(.1)
  assert.equal(a.ending.state,'over')
  assert.equal(a.ending.result.how,'reactor')
  assert.equal(a.score.ended,false)
  a.time+=10
  run(.1)
  assert.equal(a.score.ended,true)
})
