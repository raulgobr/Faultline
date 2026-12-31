import test from 'node:test'
import assert from 'node:assert/strict'
import {ID,MAT,part,vec} from '../src/game/common.js'
import {Mounting,LOOSE} from '../src/game/mounting.js'
import {Physics} from '../src/game/physics.js'
import {Arena} from '../src/game/arena.js'
import {createStructures} from '../src/game/steelwork.js'

// A solver that only writes down what it is told to make.
function solver(){
  const made=[]
  return {made,craters:{lay(){},mount(a){made.push(a)}},solid(p,s){made.push(p)},
    rebuild(b){b.colliders=[1];made.push(b)},mount(o){o.collider=1;made.push(o)},mountBridge(m){m.collider=1;made.push(m)}}
}
const tower=(x,z)=>({x,z,w:20,d:20,top:20,colliders:[]})
const prop=(x,z)=>({p:vec(x,1,z),q:ID,s:vec(1,2,1),collider:null})
// On the west shore, on the east shore and at home.
const WEST=-640,EAST=640
const world=(eye=vec(0,2,0))=>({viewer:eye,active:new Set(),falling:[]})

test('only what stands on a far shore has to wait',()=>{
  const ph=solver(),queue=new Mounting(ph),home=tower(0,0),north=tower(100,-600),bin=prop(-60,-540),far=tower(WEST,0)
  assert.deepEqual([home,north,far].map(b=>queue.add('tower',b)),[true,true,false])
  assert.ok(queue.add('prop',bin))
  assert.ok(home.colliders.length&&north.colliders.length&&!far.colliders.length)
  queue.finish()
  assert.ok(far.colliders.length&&ph.mounting===null)
})

test('the nearest shore comes first and in the end nothing waits any more',()=>{
  const ph=solver(),queue=ph.mounting=new Mounting(ph),west=[],east=[]
  for(let i=0;i<200;i++){west.push(prop(WEST,i-100));east.push(prop(EAST,i-100))}
  for(const o of [...east,...west])queue.add('prop',o)
  const arena=world(vec(-100,2,0))
  queue.step(arena)
  assert.ok(west.some(o=>o.collider)&&!east.some(o=>o.collider))
  let steps=1
  while(ph.mounting&&steps<200){queue.step(arena);steps++}
  assert.ok([...west,...east].every(o=>o.collider))
  // Everything once, and never so much at a time that the rays notice.
  assert.equal(ph.made.length,400)
  assert.ok(steps>3&&steps<200,`${steps} steps`)
})

test('while a game is prepared only what the player could touch is made',()=>{
  const ph=solver(),queue=ph.mounting=new Mounting(ph),near=prop(WEST,0),far=prop(WEST,150),arena=world(vec(WEST,2,20))
  queue.add('prop',near);queue.add('prop',far)
  queue.held=true
  for(let i=0;i<48;i++)queue.step(arena)
  assert.ok(near.collider&&!far.collider)
  queue.held=false
  for(let i=0;i<3&&ph.mounting;i++)queue.step(arena)
  assert.ok(far.collider&&!ph.mounting)
})

test('around the player and around whatever is loose everything is solid at once',()=>{
  const ph=solver(),queue=ph.mounting=new Mounting(ph),list=[]
  for(let i=0;i<4000;i++)list.push(prop(EAST+(i%60)*3-90,Math.floor(i/60)*8-260))
  for(const o of list)queue.add('prop',o)
  const eye=vec(EAST,2,0),stray={p:vec(EAST,1,200),s:vec(1,1,1)},arena=world(eye)
  arena.active.add(stray)
  queue.step(arena)
  assert.ok(list.filter(o=>o.p.distanceTo(eye)<90).every(o=>o.collider))
  assert.ok(list.some(o=>!o.collider),'the rest may wait')
  for(let i=0;i<12;i++)if(ph.mounting)queue.step(arena)
  assert.ok(list.filter(o=>o.p.distanceTo(stray.p)<LOOSE).every(o=>o.collider))
})

test('a ray finds what it would hit and leaves the rest alone',()=>{
  const ph=solver(),queue=new Mounting(ph),hit=tower(WEST,0),behind=tower(WEST-60,0),beside=tower(WEST,200)
  for(const b of [hit,behind,beside])queue.add('tower',b)
  queue.ray(vec(0,10,0),vec(-1,0,0),420)
  assert.equal(ph.made.length,0,'too short')
  queue.ray(vec(-300,10,0),vec(-1,0,0),420)
  assert.ok(hit.colliders.length&&behind.colliders.length&&!beside.colliders.length)
})

test('what has left the city before its turn does not come back',()=>{
  const ph=solver(),queue=new Mounting(ph),lost=prop(EAST,0),member={structure:{},p:vec(EAST,9,40),s:vec(2,2,2),standing:true,collider:null}
  queue.add('prop',lost)
  queue.add('member',member)
  queue.drop(lost)
  member.standing=false
  queue.finish()
  assert.ok(!lost.collider&&!member.collider)
})

test('the game: a far house is hit, burst and driven into as if it had always been solid',async t=>{
  await Physics.ready()
  let house,bin
  const arena=new Arena('free',()=>{},true,{areas:[kit=>{
    const lot=kit.lots[0],x=(lot.x0+lot.x1)/2,z=(lot.z0+lot.z1)/2
    house=kit.tower(x,z,{nx:4,nz:4,levels:3})
    bin=kit.prop('bin',x+14,z,vec(.8,1.1,.8),[part(0,.55,0,.8,1.1,.8,0x334433,MAT.METAL)])
    kit.structure({name:'Mast',category:'structure',x:x-16,z,members:[
      {id:'foot',parts:[part(0,3,0,1,6,1,0x777777,MAT.METAL)]},{id:'top',parts:[part(0,9,0,.8,6,.8,0x777777,MAT.METAL)],on:['foot']}]})
  }]})
  t.after(()=>arena.dispose())
  for(const _ of arena.colliders());
  arena.structures=createStructures(arena)
  const {physics}=arena,[mast]=arena.structures.list,top=mast.ids.get('top')
  assert.ok(physics.mounting&&!house.colliders.length&&!bin.collider&&!top.collider)
  assert.ok(arena.city.towers.filter(b=>!b.area).every(b=>b.colliders.length))
  // People on that shore stand on its boards before those are solid.
  const deck=arena.city.fixed.find(a=>a.p.z< -900&&a.p.y+a.s.y/2>.25&&a.p.y+a.s.y/2<.6&&a.s.x>2&&a.s.z>2&&a.mat===MAT.PAVING)
  if(deck)assert.ok(arena.craters.floors.at(deck.p.x,deck.p.z)>=deck.p.y+deck.s.y/2-1e-6)
  // A shot along the south side of the house, into the mast.
  const mastRay=physics.ray(vec(top.p.x,top.p.y,top.p.z+120),vec(0,0,-1),200)
  assert.ok(mastRay.obj===top)
  assert.ok(!bin.collider,'nobody has come near it')
  const front=physics.ray(vec(house.x,6,house.z+200),vec(0,0,-1),400)
  assert.ok(front.obj===house&&front.tile?.alive)
  assert.ok(Math.abs(front.p.z-house.z-house.d/2)<1.5)
  // The explosion takes the wall and throws the bin.
  arena.blast(vec(bin.p.x-3,1.5,bin.p.z),9)
  assert.ok(bin.active&&bin.body)
  assert.ok(house.rows.some(r=>r.tiles.some(a=>!a.alive)))
  const act={origin:vec(0,1.7,20),dir:vec(0,0,-1)}
  for(let i=0;i<400&&physics.mounting;i++)arena.step(1/60,act)
  assert.ok(!physics.mounting,'nothing waits after a few seconds')
  assert.ok(bin.p.y>-2&&arena.city.props.every(o=>o.collider||o.active||!arena.objects.includes(o)))
})
