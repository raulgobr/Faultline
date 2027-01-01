import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {createLivestock} from '../src/game/livestock.js'
import {vec} from '../src/game/common.js'

// The pets of Fernhill: dogs in gardens and on leads, cats on walls and roofs.
await Physics.ready()
let farm=null
const arena=new Arena('free',(kind,p,size,dir,obj)=>farm?.event(kind,p,size,dir,obj),false,{areas:['hills']})
const player={eye:vec(60,1.9,-1000)}
farm=arena.livestock=createLivestock(arena,player)
const [home]=farm.homes
const run=seconds=>{for(let i=0;i<seconds*60;i++){arena.time+=1/60;arena.physics.steps++;farm.step(1/60)}}
const down=vec(0,-1,0)

test('dogs find a garden and cats a seat with something under them',()=>{
  run(25)
  const dogs=home.dogs.filter(a=>!a.hidden),cats=home.climbers.filter(a=>!a.hidden)
  assert.ok(dogs.length>=4&&cats.length>=3,dogs.length+' dogs, '+cats.length+' cats')
  for(const a of cats){
    const hit=arena.physics.ray(a.p.clone().setY(a.p.y+.4),down,1)
    assert.ok(hit&&Math.abs(hit.p.y-a.p.y)<.08,'sits on something')
    assert.ok(a.p.y-farm.ground(a.p.x,a.p.z)>.4,'above the ground')
  }
  for(const a of dogs)assert.ok(Math.abs(a.p.y-farm.ground(a.p.x,a.p.z))<.2,'on the lawn')
})
test('a cat leaps down and runs when something bangs',()=>{
  const cat=home.climbers.find(a=>!a.hidden),high=cat.p.y,{x,z}=cat.p
  player.eye.set(x+14,1.9,z)
  run(.3)
  farm.event('blast',vec(x+4,1,z),1)
  if(cat.loose)return
  run(3)
  assert.equal(cat.high,null)
  assert.ok(cat.p.y<high-.3&&cat.away(x,z)>4,'down and away '+cat.away(x,z).toFixed(1))
})
test('a dog on a lead walks beside its owner and stays when he goes indoors',()=>{
  const owner={p:vec(40,.1,-1000),v:vec(1.2,0,0),face:vec(1,0,0),role:'civilian',panic:0}
  arena.crowd={people:[owner]}
  player.eye.set(75,1.9,-1004)
  const dog=()=>home.walkers.find(a=>a.owner)
  for(let i=0;i<60*14;i++){owner.p.x+=owner.v.x/60;run(1/60)}
  const a=dog()
  assert.ok(a&&!a.hidden&&owner.hound===a)
  assert.ok(a.away(owner.p.x,owner.p.z)<2.4,'close '+a.away(owner.p.x,owner.p.z).toFixed(1))
  owner.indoor=true
  run(.5)
  assert.ok(!a.owner&&!owner.hound&&!a.hidden)
  arena.crowd=null
})
