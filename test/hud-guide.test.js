import {test} from 'node:test'
import assert from 'node:assert/strict'
import {UPGRADES} from '../src/game/upgrades.js'
import {vec} from '../src/game/common.js'
import {Guide,dustAt} from '../src/guide.js'

const FRAME=1/60
const cloud=o=>({kind:'dust',x:0,z:0,r:30,top:40,far:150,reach:150,...o})
function scene({plumes=[],bridges=[],petrol}={}){
  const arena={time:0,crowd:{smoke:{plumes}},city:{bridges},bridges,petrol}
  const player={eye:vec(0,1.7,0),dir:vec(0,0,-1),craft:null,vanished:false}
  return {arena,player}
}
// Plays `seconds` of frames and collects what the guide has to say.
function watch(guide,{arena,player},seconds,from=0){
  const news=[]
  let tips=0,shown=false
  for(let i=0;i<Math.round(seconds/FRAME);i++){
    const line=guide.look(arena,player,from+i*FRAME)
    if(line)news.push(line)
    if(guide.tip&&!shown)tips++
    shown=guide.tip
  }
  return {news,tips}
}

test('the nearest vehicle is asked for at most four times a second, and not from the seat of one',()=>{
  const {arena,player}=scene(),tank={name:'Tank',dist:3}
  let asked=0
  const guide=new Guide(()=>{asked++;return tank})
  watch(guide,{arena,player},1)
  assert.ok(asked>=3&&asked<=4,asked+' searches in a second')
  assert.ok(guide.near===tank)
  player.craft={name:'Tank'}
  asked=0
  watch(guide,{arena,player},1,1)
  assert.ok(asked===0&&guide.near===null)
})

test('a new run forgets the vehicle, the hints and the news of the last one',()=>{
  const first=scene({plumes:[cloud()]}),second=scene()
  const guide=new Guide(()=>null)
  assert.equal(watch(guide,first,4).tips,1)
  watch(guide,second,1)
  assert.ok(!guide.tip&&guide.near===null)
  assert.equal(watch(guide,scene({plumes:[cloud()]}),4).tips,1)
})

test('dust counts inside the cloud only, thins out at its edge and fades with time',()=>{
  const {arena}=scene({plumes:[cloud()]}),at=(x,y,z)=>dustAt(arena,vec(x,y,z))
  assert.equal(at(0,1.7,0),1)
  assert.equal(at(31,1.7,0),0)
  assert.ok(at(27,1.7,0)>0&&at(27,1.7,0)<1)
  assert.equal(at(0,41,0),0)
  arena.crowd.smoke.plumes[0].reach=30
  assert.ok(Math.abs(at(0,1.7,0)-.2)<1e-9)
  arena.crowd.smoke.plumes[0].kind='fire'
  assert.equal(at(0,1.7,0),0)
  assert.equal(dustAt({},vec()),0)
})

test('two seconds in thick dust without the mask bring the hint, twice in a run at most',()=>{
  const run=scene({plumes:[cloud()]}),guide=new Guide(()=>null)
  watch(guide,run,1.7)
  assert.ok(!guide.tip)
  watch(guide,run,.8,1.7)
  assert.ok(guide.tip)
  // It goes away by itself and comes back once, not again and again.
  assert.equal(watch(guide,run,120,2.5).tips,2)
  assert.ok(!guide.tip)
})

test('a breath of clear air starts the two seconds again',()=>{
  const run=scene({plumes:[cloud()]}),guide=new Guide(()=>null)
  let now=0
  for(let i=0;i<10;i++){
    run.player.eye.x=0
    assert.equal(watch(guide,run,1.5,now).tips,0)
    now+=1.5
    run.player.eye.x=90
    watch(guide,run,.5,now)
    now+=.5
  }
})

test('nobody who wears the mask, has found it, or stands in a room is told about it',()=>{
  const run=scene({plumes:[cloud()]}),guide=new Guide(()=>null)
  run.arena.inside={floor:0}
  assert.equal(watch(guide,run,5).tips,0)
  run.arena.inside=null
  watch(guide,run,3,5)
  assert.ok(guide.tip)
  run.player.mask=true
  watch(guide,run,.3,8)
  assert.ok(!guide.tip)
  run.player.mask=false
  assert.equal(watch(guide,run,60,8.3).tips,0)
})

test('the first step into a tower says once in a run where the stairs lead',()=>{
  const run=scene(),guide=new Guide(()=>null),line='The stairs lead up to the roof'
  assert.deepEqual(watch(guide,run,1).news,[])
  // Whoever lands on an upper floor through a window has other things to see.
  run.arena.inside={floor:7}
  assert.deepEqual(watch(guide,run,1,1).news,[])
  run.arena.inside={floor:0}
  assert.deepEqual(watch(guide,run,1,2).news,[line])
  run.arena.inside=null
  watch(guide,run,1,3)
  run.arena.inside={floor:0}
  assert.deepEqual(watch(guide,run,1,4).news,[])
  // A new city, a new run.
  const next=scene()
  next.arena.inside={floor:0}
  assert.deepEqual(watch(guide,next,1,5).news,[line])
})

test('the last bridge to fall is news once, also when none was driven on before',()=>{
  const bridges=[{roadOpen:true},{roadOpen:true},{roadOpen:false}],run=scene({bridges})
  const guide=new Guide(()=>null)
  assert.deepEqual(watch(guide,run,1).news,[])
  bridges[0].roadOpen=false
  assert.deepEqual(watch(guide,run,1,1).news,[])
  bridges[1].roadOpen=false
  assert.deepEqual(watch(guide,run,9,2).news,['All bridges down: the army lands by boat'])
})

test('each petrol station that burns down is news once, and a city without any is fine',()=>{
  const petrol=[{name:'Quay Fuel',alive:true},{name:'Harbor Gas',alive:true}],run=scene({petrol})
  const guide=new Guide(()=>null)
  assert.deepEqual(watch(guide,run,1).news,[])
  petrol[0].alive=false
  assert.deepEqual(watch(guide,run,2,1).news,['Petrol station destroyed'])
  petrol[1].alive=false
  assert.deepEqual(watch(guide,run,2,3).news,['Petrol station destroyed'])
  assert.deepEqual(watch(new Guide(()=>null),scene(),1).news,[])
})

// A city with a career. `more` goes into the career.
function town(more,{mode='free',run=null}={}){
  const made=scene()
  Object.assign(made.arena,{career:{points:0,owned:{},missions:{},...more},missions:{run},score:{mode}})
  return made
}
const cheapest=Math.min(...UPGRADES.map(upgrade=>upgrade.prices[0]))
const upgrades=/upgrade: press I/,missions=/Missions are waiting: press O/

test('enough points for the first upgrade are news once, not for somebody who has bought one',()=>{
  const guide=new Guide(()=>null),poor=town({points:cheapest-1})
  assert.deepEqual(watch(guide,poor,2).news,[])
  poor.arena.career.points=cheapest
  const {news}=watch(guide,poor,5,2)
  assert.ok(news.length===1&&upgrades.test(news[0]))
  assert.deepEqual(watch(new Guide(()=>null),town({points:cheapest*3,owned:{armor:1}}),5).news,[])
})

test('missions are mentioned after a while, unless one runs, was done, or the clock ticks',()=>{
  const lines=made=>watch(new Guide(()=>null),made,90).news
  const [line,...others]=lines(town({}))
  assert.ok(missions.test(line)&&!others.length)
  assert.deepEqual(watch(new Guide(()=>null),town({}),60).news,[])
  assert.deepEqual(lines(town({},{run:{}})),[])
  assert.deepEqual(lines(town({missions:{convoy:{medal:1}}})),[])
  assert.deepEqual(lines(town({points:cheapest*3},{mode:'rush'})),[])
})

const keep='Get out of sight until the stars are gone, and the haul is yours'
const hunt=(worth,more)=>({hunted:true,worth,last:null,...more})

test('a haul worth keeping says once in a run how it becomes safe',()=>{
  const guide=new Guide(()=>null),run=town({})
  run.arena.haul=hunt(0)
  assert.deepEqual(watch(guide,run,2).news,[])
  run.arena.haul.worth=299
  assert.deepEqual(watch(guide,run,2,2).news,[])
  run.arena.haul.worth=300
  assert.deepEqual(watch(guide,run,20,4).news,[keep])
  // Half of it was lost, and the next hunt begins. It has been said.
  run.arena.haul=hunt(900,{last:{kind:'half',points:150,at:24}})
  assert.deepEqual(watch(guide,run,10,24).news,[])
  const next=town({})
  next.arena.haul=hunt(500)
  assert.deepEqual(watch(guide,next,10,34).news,[keep])
})

test('nobody who has made a haul safe, and nobody in a time attack, is told how',()=>{
  const safe={kind:'safe',points:120,at:3},run=town({}),guide=new Guide(()=>null)
  run.arena.haul=hunt(0,{hunted:false,last:safe})
  watch(guide,run,1)
  run.arena.haul=hunt(4000,{last:{kind:'half',points:10,at:9}})
  assert.deepEqual(watch(guide,run,20,1).news,[])
  const rush=town({},{mode:'rush'})
  rush.arena.haul=hunt(4000)
  assert.deepEqual(watch(new Guide(()=>null),rush,20).news,[])
})

test('the haul waits until another line has been read, and until the hint about the mask is gone',()=>{
  const guide=new Guide(()=>null),run=town({points:cheapest})
  run.arena.haul=hunt(500)
  const [first,...others]=watch(guide,run,3).news
  assert.ok(upgrades.test(first)&&!others.length)
  assert.deepEqual(watch(guide,run,7,3).news,[keep])

  const dusty=town({}),other=new Guide(()=>null)
  dusty.arena.crowd.smoke.plumes.push(cloud())
  watch(other,dusty,3)
  assert.ok(other.tip)
  dusty.arena.haul=hunt(500)
  assert.deepEqual(watch(other,dusty,1,3).news,[])
  assert.deepEqual(watch(other,dusty,9,4).news,[keep])
})
