import test from 'node:test'
import assert from 'node:assert/strict'
import {vec,UP} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {MOOD} from '../src/game/crowd-mood.js'
import {noticeStall} from '../src/game/crowd-walk.js'

const dt=1/60
const eye=vec(0,2,0)
const block=(x,z,w=26,d=26,floors=9)=>({kind:'tower',x,z,w,d,base:.22,top:.22+floors*4,nx:5,nz:5,dx:w/5,dz:d/5,
  rows:Array.from({length:floors},(_,f)=>({f}))})
function fixture(towers=[]){
  const arena={city:{towers,props:[]},cars:[],ruins:[],falling:[],physics:{ray:()=>null},
    response:{units:[],hidden:true},fx:{fires:[]}}
  const c=arena.crowd=new Crowd(arena)
  while(c.people.length)c.remove(c.people.length-1)
  c.refreshBins()
  return {arena,c}
}
// A row of people along one pavement, with room to pass one another.
function line(c,n,at){
  const list=[]
  for(let i=0;i<n;i++){
    const a=c.add(at(i))
    a.from=a.dest
    a.dest=a.from.links[i%2]
    list.push(a)
  }
  return list
}
const run=(c,seconds,each)=>{for(let i=0;i<Math.round(seconds/dt);i++){c.step(dt,eye);each?.(i)}}
const count=(list,mood)=>list.filter(a=>a.mood===mood).length

test('MOOD-01 at a distant blast some freeze, a few film and the others run, the same way in every session',()=>{
  const session=()=>{
    const {c}=fixture(),list=line(c,48,i=>vec(10.8,.22,-24+i))
    c.event('blast',vec(-24,4,0),9.6)
    run(c,.9)
    return {c,list,moods:list.map(a=>a.mood)}
  }
  const {c,list,moods}=session()
  assert.deepEqual(moods,session().moods)
  const frozen=count(list,MOOD.STARTLED),filming=count(list,MOOD.FILMING),running=count(list,MOOD.FLEEING)
  assert.ok(frozen>=6&&filming>=2&&running>=20,`${frozen} frozen, ${filming} filming, ${running} running`)
  const standing=list.filter(a=>a.mood===MOOD.STARTLED||a.mood===MOOD.FILMING)
  // Runners may still brush past and nudge them aside.
  assert.ok(standing.filter(a=>a.speed<.3).length>standing.length*.6)
  for(const a of standing){
    assert.ok(a.speed<2&&a.panic>0)
    // They turn towards what they are looking at and raise the head.
    assert.ok(a.face.x*(a.look.x-a.p.x)+a.face.z*(a.look.z-a.p.z)>0&&a.nod<0)
  }
  run(c,7.5)
  assert.equal(count(list,MOOD.STARTLED)+count(list,MOOD.FILMING),0)
  assert.ok(list.every(a=>a.nod===0))
})

test('MOOD-02 nobody close to the danger stands still, and a second danger ends every pause',()=>{
  const {c}=fixture(),near=line(c,16,i=>vec(10.8,.22,-8+i))
  c.event('blast',vec(1,2,0),5)
  run(c,.6)
  assert.ok(near.every(a=>a.mood!==MOOD.STARTLED&&a.mood!==MOOD.FILMING))
  const far=line(c,16,i=>vec(66.8,.22,-8+i))
  c.event('blast',vec(20,4,0),9.6)
  run(c,.7)
  const paused=far.filter(a=>a.act)
  assert.ok(paused.length>2)
  c.event('blast',vec(60,2,-20),6)
  run(c,.5)
  assert.ok(paused.every(a=>!a.act&&a.panic>0))
})

test('MOOD-03 a groan warns the street, and those below the lean leave its path sideways',()=>{
  const b=block(28,28),{c}=fixture([b,block(84,28)])
  // The tower leans towards positive x across Third Avenue.
  const below=line(c,14,i=>vec(45.3+(i%2)*1.2,.22,21+i))
  c.event('creak',vec(28,9,28),9,vec(1,0,0))
  run(c,.6)
  assert.ok(below.every(a=>a.panic>0&&!a.act))
  const zone=c.danger.zones[0]
  assert.ok(zone.contains(50,28)&&!zone.contains(28,70)&&!zone.contains(4,28))
  run(c,5)
  assert.ok(below.filter(a=>zone.contains(a.p.x,a.p.z)).length<=2)
})

test('MOOD-04 thick dust reaches people in order of distance, slows them down and clears again',()=>{
  const {c}=fixture([block(28,28)])
  const near=c.add(vec(10.8,.22,50)),far=c.add(vec(10.8,.22,78))
  for(const a of [near,far]){a.from=a.dest;a.dest=a.from.links[0]}
  const caught=new Map()
  let slowest=9
  c.event('impact',vec(20,.5,48),16,UP,{kind:'falling',materialVolume:1900,s:vec(26,30,26),dir:vec(-1,0,0)})
  run(c,9,()=>{
    for(const a of [near,far])if(a.mood===MOOD.COUGHING){
      if(!caught.has(a))caught.set(a,c.time)
      if(c.time>caught.get(a)+1)slowest=Math.min(slowest,a.speed)
    }
  })
  assert.ok(caught.get(near)<1.6)
  assert.ok(!caught.has(far)||caught.get(far)>caught.get(near))
  assert.ok(slowest<3)
  run(c,45)
  assert.ok(near.mood!==MOOD.COUGHING&&far.mood!==MOOD.COUGHING&&!c.danger.dusty)
})

test('MOOD-05 a helpful neighbour gets someone who fell back on their feet sooner',()=>{
  const alone=fixture().c,pair=fixture().c
  const falls=(c,helper)=>{
    const a=c.add(vec(10.8,.22,4))
    a.from=a.dest;a.dest=a.from.links[0]
    let b=null
    if(helper){
      b=c.add(vec(10.8,.22,8.5))
      b.from=b.dest;b.dest=b.from.links[0]
      b.trait=.95
      c.alarm(b,vec(10,.2,40))
    }
    c.alarm(a,vec(10,.2,40))
    c.trip(a,3.4)
    let up=0,helped=false
    run(c,5,()=>{
      if(!up&&a.mood!==MOOD.FALLEN)up=c.time
      if(b?.mood===MOOD.HELPING)helped=true
    })
    return {up,helped,a,b}
  }
  const slow=falls(alone,false),quick=falls(pair,true)
  assert.ok(slow.up>3.2)
  assert.ok(quick.helped&&quick.up<slow.up-.6)
  assert.ok(!quick.a.partner&&!quick.b.partner&&pair.fallen.length===0)
})

test('MOOD-06 a bad fall leaves a limp that outlasts the shock and slows the walk',()=>{
  const {c}=fixture()
  const a=c.add(vec(10.8,.22,-20)),b=c.add(vec(-10.8,.22,-20))
  for(const p of [a,b]){p.from=p.dest;p.dest=p.from.links[1];p.pace=1.4}
  c.limp(a,.8,30)
  run(c,3)
  assert.equal(a.mood,MOOD.LIMPING)
  assert.ok(a.speed<b.speed*.75,`${a.speed} against ${b.speed}`)
  run(c,30)
  assert.ok(a.limp===0&&a.mood===MOOD.CALM)
})

test('MOOD-07 a person who dies or leaves releases the hand they were holding',()=>{
  const {c}=fixture()
  const a=c.add(vec(10.8,.22,4)),b=c.add(vec(10.8,.22,6))
  for(const p of [a,b]){p.from=p.dest;p.dest=p.from.links[0];c.alarm(p,vec(10,.2,40))}
  b.trait=.95
  c.trip(a,6)
  run(c,1.2)
  assert.ok(a.partner===b&&b.partner===a)
  c.kill(a,vec(0,0,1),2)
  assert.ok(!b.partner&&!c.fallen.includes(a))
  run(c,.5)
  assert.notEqual(b.mood,MOOD.HELPING)
})
test('MOOD-08 a spectator who cannot reach the cordon gives the place back',()=>{
  const {c}=fixture(),[a]=line(c,1,()=>vec(10.8,.22,0)),show={watchers:1}
  Object.assign(a,{show,spot:vec(10.8,.22,30),speed:0})
  for(let i=0;i<1.8/dt;i++)noticeStall(c,a,dt)
  assert.ok(a.show===show)
  for(let i=0;i<.2/dt;i++)noticeStall(c,a,dt)
  assert.ok(show.watchers===0&&!a.show&&!a.spot)
})
