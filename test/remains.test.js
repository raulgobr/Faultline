import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {REMAINS,WAITS,FADES,GONE} from '../src/game/remains.js'

const dt=1/60,eye=vec(20,1.7,30)
function street(){
  const arena={city:{towers:[],props:[]},cars:[],projectiles:[],score:{casualty(){}},emit(){},
    response:{units:[],player:{eye,dir:vec(0,0,-1)}}}
  const crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  const step=seconds=>{for(let i=Math.round(seconds/dt);i>0;i--)crowd.step(dt,eye)}
  // Somebody who has been lying there for a while.
  const body=(x,z)=>{
    const a=crowd.add(vec(x,.02,z))
    a.dead=a.settled=true
    a.deathAge=WAITS-.05
    crowd.unindex(a)
    return a
  }
  return {arena,crowd,step,body}
}
const lies=(crowd,a)=>crowd.people.includes(a)&&a.coverage===1

test('A body stays where it fell, and takes no place from the living',()=>{
  const {crowd,step}=street(),a=crowd.add(vec(20,.02,22)),{maxPeople,evacuationLimit}=crowd
  crowd.kill(a,vec(1,0,0),3.8,{weapon:'auto',variant:null,bodyPart:'torso',point:a.p.clone().setY(1.3)})
  step(9)
  assert.ok(a.settled)
  const place=[...a.ragdoll.body.p]
  step(25)
  assert.ok(lies(crowd,a)&&a.ragdoll.body.p.every((v,i)=>v===place[i]))
  assert.equal(crowd.maxPeople,maxPeople+1)
  assert.equal(crowd.evacuationLimit,evacuationLimit+1)
})

test('Only so many stay: the farthest make room for the next, and those out of sight at once',()=>{
  const {crowd,step,body}=street(),near=[],far=[]
  for(let i=0;i<REMAINS;i++)near.push(body(12+i%10,31+Math.floor(i/10)))
  for(let i=0;i<5;i++)far.push(body(12+i,60))
  step(1)
  assert.ok(near.every(a=>lies(crowd,a)),'the near ones stay')
  assert.ok(far.every(a=>!crowd.people.includes(a)),'behind the player nobody sees them go')
})

test('A body in view fades before it goes, unless another one is out of sight',()=>{
  const {crowd,step,body}=street(),front=body(20,5),behind=body(20,53)
  for(let i=1;i<REMAINS;i++)body(12+i%10,20+Math.floor(i/10))
  step(.5)
  assert.ok(lies(crowd,front)&&!crowd.people.includes(behind),'the one behind the player goes first')
  const other=body(21,20)
  step(.5)
  assert.ok(front.deathAge>FADES&&front.deathAge<GONE&&front.coverage<1&&front.coverage>0)
  step(.6)
  assert.ok(!crowd.people.includes(front)&&lies(crowd,other))
})

test('Many who die far away do not stay for long',()=>{
  const {crowd,step,body}=street()
  for(let i=0;i<300;i++)body(i%30,120+Math.floor(i/30))
  step(8)
  assert.ok(crowd.people.length<=REMAINS+2)
})
