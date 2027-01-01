// What the random play (tools/sim/soak.mjs) has found, asked of the whole world at once.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {Arena} from '../src/game/arena.js'
import {Batch} from '../src/game/batches.js'
import {Crowd} from '../src/game/crowd.js'
import {Effects} from '../src/game/effects.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {SceneBatches} from '../src/game/render-scene.js'
import {Response} from '../src/game/response.js'
import {wreckOf} from '../src/game/steelwork-fall.js'
import {createSystems} from '../src/game/systems.js'
import {quat,vec} from '../src/game/common.js'

await Physics.ready()
const sources=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(f=>f.isDirectory()?sources(new URL(f.name+'/',dir)):
  f.name.endsWith('.js')?[readFileSync(new URL(f.name,dir),'utf8')]:[])

// A cooling tower that fell sent its groan with the whole structure. The terminal took
// it for a piece of one, and the step of the game stopped there.
test('every system takes every event, whatever object comes with it',()=>{
  const kinds=new Set(sources(new URL('../src/game/',import.meta.url)).flatMap(text=>[...text.matchAll(/emit(?:\?\.)?\('(\w+)'/g)].map(m=>m[1])))
  assert.ok(kinds.size>100,kinds.size+' kinds of events')
  const arena=new Arena('free',()=>{},false,{areas:true}),player=new Player(),p=vec(3,2,-40)
  player.eye.copy(p)
  arena.crowd=new Crowd(arena)
  arena.response=new Response(arena,player)
  createSystems(arena,player)
  // Who else listens, in the words of start() in main.js.
  const fx=arena.fx=new Effects(),others=[{name:'crowd',event:(...a)=>arena.crowd.event(...a)},{name:'response',event:(...a)=>arena.response.event(...a)},
    {name:'effects',event:(kind,at,size,dir,obj)=>fx.emit(kind,at,size,player.eye,dir,obj)}]
  const {list}=arena.structures,s=list.find(a=>a.area==='power')??list[0],[member]=s.members
  const objects={none:null,nothing:undefined,empty:{},structure:s,member,wreck:{members:[member],p:p.clone(),s:vec(1,1,1),mass:9,structure:s},
    pieces:{members:[],p:p.clone(),s:vec(1,1,1)},car:arena.cars[0],tower:arena.city.towers[0],person:arena.crowd.people[0],
    plane:arena.airtraffic?.planes[0],cabin:arena.cableway,notice:{text:'A',sub:'B',tone:'bad'}},failed=new Set()
  // Nobody is paid and nobody is wanted for any of this.
  arena.unpaid=true
  for(const system of [...arena.listeners,...others])for(const kind of kinds)for(const [name,obj] of Object.entries(objects)){
    try{system.event(kind,p.clone(),3,vec(0,1,0),obj)}
    catch(error){failed.add(`${system.name} ${kind} ${name}: ${error.message}`)}
  }
  arena.dispose()
  assert.deepEqual([...failed].slice(0,20),[])
})

// Steel that lands on a bridge, on a house or in a wreck: the parts of a bridge stand as
// those of a crane do, and were taken for them.
test('a piece of steel may land on anything',()=>{
  const arena=new Arena('free',()=>{},false,{areas:true}),player=new Player(),p=vec(0,3,0),up=vec(0,1,0)
  createSystems(arena,player)
  const {structures}=arena,member=structures.list.find(s=>s.members.length>3).members.at(-1)
  structures.strike(member,member.maxHp+50,member.p.clone(),vec(1,0,0))
  for(let i=0;i<12;i++)arena.step(1/60,{origin:player.eye,dir:player.dir,weapon:0,fire:false})
  const wreck=[...structures.wrecks].find(w=>w.body),units=arena.bridges.flatMap(b=>b.units),things=new Map(arena.objects.map(o=>[o.kind,o]))
  assert.ok(wreck,'the piece came off')
  assert.ok(units.some(u=>u.standing),'a bridge stands')
  const hp=units.map(u=>u.hp)
  for(const other of [...units,...things.values(),...arena.cars.slice(0,3),arena.city.towers[0],arena.airtraffic?.planes[0],...structures.list.slice(0,40).map(s=>s.members[0])].filter(Boolean))
    arena.collision(wreck,other,p,up,18,5000,null)
  assert.ok(units.every((u,i)=>u.hp===hp[i]),'the bridge looks after its own damage')
  arena.dispose()
})

// The ladder of a cement silo fell alone and had no size. The undergrowth looked for
// stones near it, in every square as far as infinity, and the game stood still for good.
test('each piece of each structure can fall alone, as a body of some size',()=>{
  const arena=new Arena('free',()=>{},false,{areas:true}),player=new Player(),bad=[]
  createSystems(arena,player)
  let count=0
  for(const s of arena.structures.list)for(const m of s.members){
    count++
    const {hulls,s:size,com,mass}=wreckOf(s,[m])
    if(!hulls.length||!(size.x>0&&size.y>0&&size.z>0&&size.length()<400&&mass>0)||!Number.isFinite(com.length()))bad.push(`${s.name}: ${m.id}`)
  }
  assert.ok(count>8000,count+' pieces')
  assert.deepEqual(bad.slice(0,20),[])
  const held=arena.cover?.plants?.solid??arena.cover?.stones
  assert.ok(held?.near,'the undergrowth has solid things')
  held.near(vec(800,0,-1480),Infinity)
  held.near(vec(800,0,-1480),NaN)
  arena.dispose()
})

// Models that every city shares remember the list they were last placed in. That led to
// the scene of the last city, and from there to all of it.
test('a scene that is over holds no city any more',()=>{
  const scene=new SceneBatches(),model=new Batch(),house={}
  model.list('box').extend(3)
  scene.world.put(house,model)
  scene.world.place(model,vec(),quat())
  scene.moving.place(model,vec(),quat())
  const {world}=scene,[own]=model.lists,into=own.sink
  assert.ok(world.owners.has(house)&&into.array.length>0)
  scene.release()
  assert.equal(world.owners.size+world.runs.size+world.lists.length,0)
  assert.equal(into.array.length+into.count,0)
  assert.equal(own.count,3,'the model itself is whole')
  const next=new SceneBatches()
  next.moving.place(model,vec(),quat())
  assert.equal(next.moving.list('box').count,3)
})
