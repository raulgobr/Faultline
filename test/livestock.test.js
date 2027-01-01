import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {createLivestock} from '../src/game/livestock.js'
import {vec} from '../src/game/common.js'

// The farm alone: a city with one district and the animals, without its other systems.
await Physics.ready()
const heard=[]
const arena=new Arena('free',(kind,p,size,dir,obj)=>{heard.push(kind);farm?.event(kind,p,size,dir,obj)},false,{areas:['goldfield']})
const player={eye:vec(0,2,0)}
let farm=null
farm=arena.livestock=createLivestock(arena,player)
const pasture=id=>farm.pastures.find(f=>f.id===id)
const stand=(x,z)=>{player.eye.set(x,farm.ground(x,z)+1.7,z)}
function run(seconds){
  for(let i=0;i<seconds*60;i++){
    arena.time+=1/60
    arena.physics.steps++
    farm.step(1/60)
  }
}
const inside=(f,a,m=.05)=>a.p.x>f.left-m&&a.p.x<f.right+m&&a.p.z>f.top-m&&a.p.z<f.bottom+m

test('a herd stays on its pasture and most of it grazes',()=>{
  const f=pasture('north')
  stand(720,-1200)
  run(40)
  const cows=f.herds[0].members
  assert.equal(cows.length,21)
  assert.ok(cows.every(a=>inside(f,a)))
  assert.ok(cows.filter(a=>a.stance.down>.5||a.stance.lie>.5).length>8,'grazing or lying')
  assert.ok(cows.every(a=>Math.abs(a.p.y-farm.ground(a.p.x,a.p.z))<.25),'on the ground')
})

test('cattle run from a blast, through the fence, and walk back later',()=>{
  const f=pasture('north'),cows=f.herds[0].members
  stand(719,-1290)
  run(1)
  const near=cows.filter(a=>a.away(719,-1270)<60)
  assert.ok(near.length>3)
  const before=near.map(a=>a.away(719,-1270))
  farm.event('shoot',vec(719,2,-1270),1,vec(0,0,1))
  farm.scare(vec(719,2,-1270),120,1.2)
  run(10)
  const moved=near.filter((a,i)=>a.away(719,-1270)>before[i]+8).length
  assert.ok(moved>near.length*.7,moved+' of '+near.length+' ran')
  assert.ok(f.fence.broken>0,'a fence gave way')
  assert.ok(cows.some(a=>a.out),'some are out')
  run(150)
  assert.ok(cows.filter(a=>!a.out).length>=cows.length-3,'back on the pasture '+cows.filter(a=>a.out).length)
})
test('sheep keep behind a whole fence',()=>{
  const f=pasture('ridge'),sheep=f.herds[0].members
  stand(536,-930)
  run(2)
  farm.scare(vec(536,5,-932),60,.8)
  run(5)
  assert.ok(sheep.filter(a=>a.out).length<=6)
  assert.ok(sheep.every(a=>a.out||inside(f,a)))
})
test('nothing moves far away from everybody',()=>{
  stand(0,0)
  run(1)
  const places=farm.list.map(a=>a.p.x+a.p.z+a.stance.phase)
  run(5)
  assert.ok(farm.list.every((a,i)=>a.p.x+a.p.z+a.stance.phase===places[i]))
  assert.equal(farm.awake.length,0)
})
test('a blow throws an animal down, a light one lets it get up again, and nobody earns points',()=>{
  const f=pasture('ridge'),[a,b]=f.herds[0].members
  stand(536,-930)
  run(.5)
  const score=arena.score??0,{x,z}=a.p
  farm.harm.knock(a,vec(3,2,0),4)
  farm.harm.knock(b,vec(9,5,0),14)
  assert.ok(a.loose.body&&a.loose.mass>.04&&a.loose.hit)
  assert.ok(arena.objects.includes(a.loose))
  for(let i=0;i<60*9;i++){arena.step(1/60,{origin:player.eye,dir:vec(0,0,-1),weapon:0,fire:false})}
  run(3)
  assert.ok(!a.dead&&!a.loose,'up again')
  run(4)
  assert.ok(a.away(x,z)>1&&a.away(x,z)<80,'runs away from the blow, '+a.away(x,z))
  assert.ok(b.dead&&b.loose,'lies still')
  const body=b.loose
  assert.ok(arena.objects.includes(body))
  stand(b.p.x+150,b.p.z)
  run(1)
  assert.ok(!arena.objects.includes(body),'taken away when nobody is near')
  assert.equal(arena.score??0,score)
})
test('a cow that is thrown over the fence walks back through the gate and never jumps',()=>{
  const f=pasture('north'),cow=f.herds[0].members.find(a=>!a.loose&&!a.dead)
  stand(f.right+14,-1260)
  cow.p.set(f.right+4,farm.ground(f.right+4,-1262),-1262)
  farm.harm.knock(cow,vec(2,2,0),4)
  for(let i=0;i<60*7&&cow.loose;i++)arena.step(1/60,{origin:player.eye,dir:vec(0,0,-1),weapon:0,fire:false}),run(1/60)
  assert.ok(!cow.loose&&cow.out&&!f.holds(cow.p.x,cow.p.z),'up again outside')
  let most=0,x=cow.p.x,z=cow.p.z
  for(let i=0;i<60*150&&cow.out;i++){run(1/60);most=Math.max(most,cow.away(x,z));x=cow.p.x;z=cow.p.z}
  assert.ok(!cow.out&&f.holds(x,z),'back on the pasture, now at '+x.toFixed(0)+' '+z.toFixed(0))
  assert.ok(most<.4,'no step is longer than '+most.toFixed(2)+' m')
})
test('the shepherd dog barks at a stranger',()=>{
  const {a}=farm.shepherds[0]
  heard.length=0
  stand(a.p.x+7,a.p.z)
  run(4)
  assert.ok(heard.includes('animalCall'))
})

test('a blast tears a gap into the fence beside it, one high above does not',()=>{
  const {fence}=pasture('ridge'),side=fence.sides.find(a=>a.gate==null),at=side.point(side.long*.3,vec()),y=farm.ground(at.x,at.z)
  const gone=()=>side.whole.filter(a=>!a).length
  stand(at.x,at.z+70)
  run(.1)
  farm.event('blast',at.setY(y+25),8)
  assert.equal(gone(),0)
  farm.event('blast',at.setY(y+.5),8)
  assert.ok(gone()>=2&&gone()<=4,`${gone()} bays`)
  assert.ok(side.open(at.x,at.z)&&arena.objects.some(a=>a.rubble&&Math.hypot(a.p.x-at.x,a.p.z-at.z)<9),'its rails lie about')
})
test('the rails of a pasture are made when somebody comes near, one side in a step',()=>{
  const sides=farm.sectors()
  stand(0,0)
  run(.2)
  assert.equal(sides.length,0,'nobody is there')
  stand(762,-1330)
  run(.1)
  assert.equal(sides.length,6)
  run(1)
  assert.equal(sides.length,4*farm.pastures.filter(f=>f.rails&&f.near<520).length,'each side once')
  // Without baked shapes the posts are boxes in the same list as the rails.
  const gate=pasture('north').fence.sides.find(a=>a.gate!=null),posts=gate.posts.filter(k=>k>=0).length
  assert.ok(posts<gate.n+1)
  assert.equal(gate.batch.list(gate.rail).count,posts+3*gate.whole.reduce((a,b)=>a+b),'nothing stands across the gate')
})
