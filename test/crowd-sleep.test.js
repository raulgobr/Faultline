import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Crowd} from '../src/game/crowd.js'
import {Effects} from '../src/game/effects.js'
import {Score} from '../src/game/score.js'
import {AREAS} from '../src/game/world.js'
import {vec} from '../src/game/common.js'
import {tile} from '../src/game/crowd-grid.js'
import {shoreCity} from './helpers/shore-city.js'

const dt=1/60,ISLE=vec(0,1.7,0),EAST=vec(620,1.7,0),FAR=vec(-640,1.7,0)
const all=AREAS.map(a=>a.id)
function town(ids=all,extra){
  const fx=new Effects(),city=shoreCity(ids,extra),score=Score?new Score():{}
  const arena={fx,city,score,projectiles:[],wells:[],cars:[],physics:{ray:()=>null},response:{units:[],shots:[]},emit(){}}
  const crowd=new Crowd(arena)
  arena.crowd=crowd
  return {arena,crowd,score}
}
const run=(crowd,seconds,eye)=>{for(let i=0;i<seconds*60;i++)crowd.step(dt,eye)}
const total=crowd=>crowd.people.length+crowd.sleep.size
const near=(list,p,r)=>list.filter(a=>a.p.distanceTo(p)<r)

test('without the new districts nobody ever sleeps',()=>{
  const {crowd}=town([]),before=crowd.people.length
  run(crowd,3,EAST)
  assert.equal(crowd.sleep.size,0)
  assert.equal(crowd.people.length,before)
})

test('people far from the player leave every list and every bin, and come back when the player does',()=>{
  const {crowd}=town(),before=crowd.people.length
  run(crowd,3,ISLE)
  assert.equal(crowd.people.length,before,'the island is awake around its middle')
  const known=new Set(crowd.people),places=new Map(crowd.people.map(a=>[a,a.p.clone()]))
  run(crowd,2,EAST)
  assert.ok(crowd.sleep.list.filter(a=>known.has(a)).length>before*.7)
  assert.equal(near(crowd.sleep.list,EAST,200).length,0,'nobody close by is asleep')
  assert.ok(near(crowd.people,EAST,150).length>30,'the Lantern Quarter is inhabited')
  for(const a of crowd.sleep.list){
    assert.ok(a.cells.length===0&&!crowd.people.includes(a))
    assert.ok(!crowd.hitBins.get(tile(a.p.x,a.p.z))?.includes(a))
  }
  const asleep=crowd.sleep.list.filter(a=>known.has(a))[0],there=asleep.p.clone()
  run(crowd,4,EAST)
  assert.ok(asleep.p.equals(there),'nobody walks in their sleep')
  run(crowd,2,ISLE)
  // Those furthest out wait until whoever was busy in the other place sleeps.
  assert.ok([...known].every(a=>crowd.people.includes(a)||a.p.distanceTo(ISLE)>245),'they are back, the closest first')
  assert.ok([...places].every(([a,p])=>a.p.distanceTo(p)<40))
  assert.ok(crowd.hitBins.get(tile(asleep.p.x,asleep.p.z)).includes(asleep))
})

test('never more people awake than the island has, and nobody is lost or doubled on a tour of the world',()=>{
  const {crowd,score}=town(),island=crowd.people.length,report=JSON.stringify(score)
  let most=0,seen=0
  for(const [x,z] of [[0,0],[200,0],[420,-56],[640,0],[640,330],[500,500],[0,600],[-300,504],[-640,330],[-640,-330],[-420,56],[0,0]]){
    run(crowd,1.5,vec(x,1.7,z))
    most=Math.max(most,crowd.people.length)
    assert.ok(total(crowd)>=seen,'the number only grows, when a district is reached')
    seen=total(crowd)
  }
  assert.ok(most<=island+150,most+' awake')
  const everyone=[...crowd.people,...crowd.sleep.list]
  assert.equal(new Set(everyone).size,everyone.length)
  assert.equal(new Set(everyone.map(a=>a.id)).size,everyone.length)
  assert.ok(everyone.length>island+500)
  assert.equal(JSON.stringify(score),report,'no number moved')
})

test('on foot, in a car or in a jet: whoever appears is far beyond the last one who is drawn',()=>{
  for(const speed of [6,40,240]){
    const {crowd}=town(['docks','oldtown'])
    run(crowd,2,ISLE)
    const known=new Set(crowd.people),eye=vec(0,30,-20),visits=speed===6?1:Math.min(20,800/speed)
    if(speed===6)eye.x=170
    let fresh=0
    for(let t=0;t<visits*(speed===6?20:1);t+=dt){
      eye.x+=speed*dt
      crowd.step(dt,eye)
      for(const a of crowd.people)if(!known.has(a)){
        known.add(a)
        fresh++
        assert.ok(a.p.distanceTo(eye)>170,speed+' m/s: '+a.p.distanceTo(eye).toFixed(0)+' m away')
      }
    }
    assert.ok(fresh>20,fresh+' met at '+speed+' m/s')
  }
})

test('whoever is hurt, afraid, trapped or with somebody else stays awake wherever the player goes',()=>{
  const {crowd}=town(['oldtown'])
  run(crowd,1,ISLE)
  const [hurt,afraid,lost,one,two,calm]=crowd.people.filter(a=>!a.act&&!a.crossing&&!a.friend&&a.p.x<0)
  hurt.injury={severity:1,remaining:60,duration:60,pause:0,side:1}
  afraid.panic=60
  lost.indoor={rows:[{}]}
  one.friend=two;two.friend=one
  for(const a of [hurt,afraid,one,two])a.wait=100
  for(let i=0;i<70;i++)crowd.sleep.step(EAST)
  for(const a of [hurt,afraid,lost,one,two])assert.ok(crowd.people.includes(a))
  assert.ok(crowd.sleep.list.includes(calm))
})

test('a blast far away wakes and hurts the same people as if they had never slept',()=>{
  const toll=[]
  let blast=null
  for(const visit of [false,true]){
    const {crowd,score}=town(['oldtown'])
    run(crowd,1,EAST)
    // Where most people are together. It is the same place in both towns.
    const busy=a=>near(crowd.people,a.p,22).length
    blast??=near(crowd.people,EAST,150).reduce((a,b)=>busy(b)>busy(a)?b:a).p.clone().setY(1)
    const here=near(crowd.people,blast,22)
    assert.ok(here.length>1)
    // Freeze everybody, so that both towns are the same at the bang.
    if(!visit){
      for(let i=0;i<70;i++)crowd.sleep.step(FAR)
      // Two who are talking stay awake until they have finished.
      assert.ok(here.filter(a=>crowd.people.includes(a)).length<here.length*.4,'asleep')
    }
    const dead=crowd.impact(blast,14,9)
    crowd.event('blast',blast,8)
    toll.push([dead,score.casualties??score.lost??0,near(crowd.people,blast,60).length,near(crowd.people,blast,60).filter(a=>a.heardAt>0||a.dead).length])
  }
  assert.ok(toll[0][0]>0)
  assert.deepEqual(toll[0],toll[1])
})

test('a ruin that has closed the way in the meantime sends a sleeper round it',()=>{
  const {crowd,arena}=town(['oldtown'])
  run(crowd,1,EAST)
  const a=crowd.people.find(b=>!b.act&&!b.crossing&&!b.friend&&b.from&&b.p.distanceTo(EAST)<200&&!b.from.rest)
  for(let i=0;i<70;i++)crowd.sleep.step(FAR)
  assert.ok(crowd.sleep.list.includes(a))
  arena.ruins=[{p:vec(a.dest.p.x,1,a.dest.p.z),s:vec(9,2,9)}]
  arena.ruinRevision=1
  crowd.updatePiles()
  const shut=a.dest
  crowd.sleep.step(EAST)
  assert.ok(crowd.people.includes(a))
  assert.ok(a.dest!==shut&&!crowd.buried(a.dest.p))
})

test('where many people live close together, the closest are awake',()=>{
  const {crowd}=town(['oldtown','pier','power']),{sleep}=crowd,middle=vec(610,1.7,40)
  crowd.step(dt,middle)
  for(const [seconds,eye] of [[0,middle],[5,middle],[2,vec(610,1.7,-20)],[0,vec(520,1.7,180)],[4,vec(520,1.7,180)]]){
    crowd.step(dt,eye)
    run(crowd,seconds,eye)
    assert.ok(crowd.people.length<=sleep.most,crowd.people.length+' awake')
    assert.equal(near(sleep.list,eye,170).length,0)
    assert.ok(near(crowd.people,eye,170).length>100)
  }
})
