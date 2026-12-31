import test from 'node:test'
import assert from 'node:assert/strict'
import {seeded,vec} from '../src/game/common.js'
import {Chains,LiveGrid,SLACK,TILE,tileKey} from '../src/game/crowd-grid.js'
import {CrowdSim} from '../src/game/crowd-sim.js'
import {crossingRoom} from '../src/game/road-course.js'

const members=(chains,at)=>{
  const list=[]
  for(let e=chains.heads[at];e>0;e=chains.next[e])list.push(chains.owner[e])
  return list.sort((a,b)=>a-b)
}
// Enough of a crowd to register people the way the real one does.
const register=()=>({hitBins:new LiveGrid(),index:CrowdSim.prototype.index,unindex:CrowdSim.prototype.unindex})
const walker=(id,x,z,more)=>({id,p:vec(x,.2,z),v:vec(),cells:[],lo:null,hi:null,dead:false,indoor:null,airborne:false,...more})
function stroll(rng,count=160){
  const crowd=register(),people=[]
  for(let id=0;id<count;id++){
    const a=walker(id,(rng()-.5)*90,(rng()-.5)*90)
    a.v.set((rng()-.5)*9,0,(rng()-.5)*9)
    crowd.index(a)
    people.push(a)
  }
  return {crowd,people}
}
// The same people as plain lists per tile, without places or chains.
function plain(people){
  const bins=new Map()
  for(const a of people)for(const key of a.cells){
    if(!bins.has(key))bins.set(key,[])
    bins.get(key).push(a)
  }
  return bins
}
const sedan=more=>({p:vec(1.82,.7,0),s:vec(1.9,1.4,4.5),velocity:9,axis:0,sign:1,bystander:null,...more})
const bend={committed:true,travel:0,enter:4,radius:6.4,length:6.4*Math.PI*.5,origin:1.82,sign:1}

test('Chains hand entries back and never lose a member',()=>{
  const chains=new Chains(),rng=seeded(11),held=Array.from({length:40},()=>new Set())
  for(let i=0;i<6000;i++){
    const at=rng()*40|0,who=rng()*300|0
    if(held[at].has(who)){chains.remove(at,who);held[at].delete(who)}
    else{chains.add(at,who);held[at].add(who)}
  }
  for(let at=0;at<40;at++)assert.deepEqual(members(chains,at),[...held[at]].sort((a,b)=>a-b))
  const size=chains.next.length,left=held.reduce((n,s)=>n+s.size,0)
  let spare=0
  for(let e=chains.spare;e>0;e=chains.next[e])spare++
  assert.equal(left+spare,size-1,'every entry is in use or free, except the one that ends a chain')
})

test('The chains and the bins of the live grid name the same people',()=>{
  const rng=seeded(12),{crowd,people}=stroll(rng),{hitBins}=crowd
  for(let i=0;i<2000;i++){
    const a=people[rng()*people.length|0]
    if(rng()<.04){crowd.unindex(a);a.lo=a.hi=null}
    a.p.x+=(rng()-.5)*6
    a.p.z+=(rng()-.5)*6
    crowd.index(a)
  }
  for(let x=-8;x<8;x++)for(let z=-8;z<8;z++){
    const key=tileKey(x,z),bin=hitBins.get(key)??[]
    assert.deepEqual(members(hitBins.chains,LiveGrid.at(key)),bin.map(a=>a.id).sort((a,b)=>a-b))
  }
  for(const a of people){
    assert.ok(hitBins.people[a.id]===a)
    assert.ok(hitBins.places[2*a.id]===a.p.x&&hitBins.places[2*a.id+1]===a.p.z)
  }
})

test('Someone who leaves the grid is on no chain, and a late arrival gets a place',()=>{
  const crowd=register(),a=walker(5,3,3),late=walker(90000,3.5,3)
  crowd.index(a)
  crowd.index(late)
  const at=LiveGrid.at(0)
  assert.deepEqual(members(crowd.hitBins.chains,at),[5,90000])
  assert.equal(crowd.hitBins.places[180000],3.5)
  crowd.unindex(a)
  assert.deepEqual(members(crowd.hitBins.chains,at),[90000])
  assert.ok(crowd.hitBins.people[5]===null&&a.cells.length===0)
})

test('Somebody far out over the bay is found in a bin and breaks no chain',()=>{
  const crowd=register(),stray=walker(1,-9000,0)
  crowd.index(stray)
  assert.ok(crowd.hitBins.get(tileKey(Math.floor(-9000/TILE),0))[0]===stray)
  crowd.unindex(stray)
  assert.equal(crowd.hitBins.size,0)
})

test('A driver decides the same with chains as with plain lists of people',()=>{
  const rng=seeded(13)
  let stopped=0,near=0
  for(let i=0;i<400;i++){
    const {crowd,people}=stroll(rng,60),bins=plain(people)
    for(const a of people){a.dead=rng()<.05;a.airborne=rng()<.05}
    const axis=rng()<.5?1:0,sign=rng()<.5?1:-1
    const car=sedan({axis,sign,velocity:rng()*16,turn:rng()<.4?{...bend,sign:rng()<.5?1:-1,travel:rng()<.5?rng()*9:0}:null})
    car.p.set(rng()*20-10,.7,rng()*20-10)
    const fx=axis?sign:0,fz=axis?0:sign
    const flat=crossingRoom(car,crowd.hitBins,fx,fz,5.2,.06),company=car.bystander
    const listed=crossingRoom(car,bins,fx,fz,5.2,.06)
    assert.equal(flat,listed)
    assert.equal(company,car.bystander)
    if(listed<Infinity)stopped++
    if(company)near++
  }
  assert.ok(stopped>100&&near>30,'the comparison has to include drivers who brake')
})

test('A driver still sees somebody whom a car has pushed since their last step',()=>{
  // At walking pace a driver looks 6.95 m ahead and 3.45 m back.
  const crowd=register(),ahead=walker(1,1.82,9.3),behind=walker(2,1.82,-5.7)
  crowd.index(ahead)
  crowd.index(behind)
  const car=sedan({velocity:1}),look=()=>crossingRoom(car,crowd.hitBins,0,1,5.2,.06)
  assert.ok(look()===Infinity&&!car.bystander,'both are out of reach')
  // Nobody has told the grid about these two pushes.
  ahead.p.z-=SLACK*.96
  assert.ok(Math.abs(look()-2.77)<.01&&!car.bystander)
  behind.p.z+=SLACK*.96
  look()
  assert.ok(car.bystander,'someone at the rear bumper counts as company')
})
