import test from 'node:test'
import assert from 'node:assert/strict'
import {MAT,part,stack,vec,waterTower,yard} from '../tools/steel-yard.mjs'
import {fuelTank} from '../src/game/steelwork-parts.js'

const member=(s,id)=>s.list[0].ids.get(id)
const lowest=w=>w.hulls.reduce((y,h)=>Math.min(y,h.p.clone().applyQuaternion(w.q).add(w.p).y),Infinity)

test('a resting structure is solid, has no bodies and is found by a ray',async t=>{
  const {a,s,run}=await yard(t,[stack(0,0)])
  const bodies=a.physics.scene.bodies.len()
  run(.5)
  const hit=a.physics.ray(vec(-30,20,0),vec(1),60)
  assert.ok(hit.obj===member(s,'ring2'))
  assert.equal(a.physics.scene.bodies.len(),bodies)
  assert.equal(a.active.size,0)
  assert.equal(s.wrecks.size,0)
})

test('one leg of four may go, with the second the tank comes down on that side',async t=>{
  const {a,s,run}=await yard(t,[waterTower(0,0)])
  assert.ok(s.strike(member(s,'leg1'),500,vec(4,6,-4),vec(-1)))
  run(1)
  assert.ok(member(s,'tank').standing)
  s.strike(member(s,'leg3'),500,vec(4,6,4),vec(-1))
  assert.ok(!member(s,'tank').standing)
  const w=member(s,'tank').wreck
  assert.ok(w.body.isDynamic())
  run(5)
  const now=[...s.wrecks].reduce((x,y)=>x.mass>y.mass?x:y)
  assert.ok(now.p.x>1,'it fell to the side of the missing legs, x='+now.p.x)
  assert.ok(now.p.y<10,'it is down, y='+now.p.y)
  assert.ok(s.list[0].members.some(m=>m.standing&&m.id.startsWith('leg0')))
  assert.ok(a.score.counts.structure===1)
})

test('a stack that is cut falls over in one piece towards the side of the hit',async t=>{
  const {a,s,run}=await yard(t,[stack(0,0)])
  s.strike(member(s,'ring1'),2000,vec(3,11,0),vec(-1))
  assert.equal(s.wrecks.size,1)
  const [w]=s.wrecks
  assert.equal(w.members.length,5)
  assert.ok(member(s,'ring0').standing)
  assert.ok(a.physics.ray(vec(-20,9.4,0),vec(1),40)?.obj?.standing,'a stump of the ring that was cut still stands')
  // Slowly at first.
  run(.5)
  assert.ok(w.q.angleTo(w.structure.q)<.12)
  run(2)
  assert.ok(w.members.length===5||w.p.y<22,'whole until it lands')
  run(6)
  const far=[...s.wrecks].map(b=>b.p.x)
  assert.ok(Math.max(...far)>18,'its head lies far out, '+far.map(x=>x.toFixed(1)))
  for(const b of s.wrecks)assert.ok(lowest(b)>-1&&b.p.y<12,'on the ground, y='+b.p.y)
})

const post=(id,x,z,h=8,extra={})=>({id,mass:4,parts:[part(x,h/2,z,.6,h,.6,0x777777,MAT.METAL)],...extra})
const tank=(x,z,id='tank',extra={})=>({name:id,category:'tankfarm',x,z,members:fuelTank(id,0,0,5,8,extra)})

test('a member that burns goes up after a while, and the next tank follows',async t=>{
  const {a,s,run,of}=await yard(t,[tank(0,0),tank(13,0),tank(80,0)])
  const [one,two,far]=s.list.map(b=>b.members[0])
  s.strike(one,one.maxHp*.5,vec(-5,3,0),vec(1))
  assert.equal(of('petrolBurn').length,1)
  assert.ok(one.standing)
  run(8)
  assert.ok(!one.standing,'the leak has eaten it')
  assert.ok(of('petrolBurn')[0].obj.out,'its torch is out')
  assert.ok(of('tankRupture').length>=1&&of('petrolBlast').length>=1&&of('ignite').length>=1)
  assert.ok(two.hp<two.maxHp*.8,'the blast reached the neighbour')
  assert.equal(far.hp,far.maxHp)
  run(16)
  assert.ok(!two.standing,'which burns and follows')
  assert.ok(far.standing)
  assert.equal(a.score.counts.tankfarm,2)
})

test('only one tank goes up in a step',async t=>{
  const {s,run,of}=await yard(t,[0,1,2,3].map(i=>tank(i*12,0)))
  for(const b of s.list)s.strike(b.members[0],9999,b.members[0].p.clone(),vec(1))
  run(1.5)
  const times=of('tankRupture').map(e=>e.at)
  assert.equal(times.length,4)
  assert.equal(new Set(times).size,4)
})

test('every weapon reaches a member',async t=>{
  const {a,s,run}=await yard(t,[{name:'Posts',category:'structure',x:0,z:0,members:[post('a',0,0,8,{hp:1e5})]}])
  const m=s.list[0].members[0],origin=vec(-12,4,0),dir=vec(1),taken=work=>{const hp=m.hp;work();return hp-m.hp}
  for(const [name,weapon,seconds] of [['bolt',0,.5],['cutter',1,.3],['well',2,1.5],['meteor',3,3],['machine gun',4,.6]]){
    const lost=taken(()=>{run(seconds,{origin,dir,weapon,fire:true});run(.3)})
    assert.ok(lost>5,name+' '+lost)
  }
  const near={origin:vec(-1.5,4,0),dir}
  for(const [name,weapon] of [['axe',5],['saw',6],['sword',7]]){
    const lost=taken(()=>{run(1.4,{...near,weapon,fire:true});run(.4,near)})
    assert.ok(lost>.5,name+' '+lost)
  }
  assert.ok(taken(()=>a.blast(vec(4,2,0),12,null,null,null))>30)
})

const dig=(a,p,r)=>{const bowl=a.craters.hit(p,r,true);if(bowl)a.excavate(bowl,p);return bowl}
test('a crater under two feet brings the tower down, one beside it does not',async t=>{
  const {a,s,run}=await yard(t,[waterTower(0,0)])
  dig(a,vec(30,0,0),9)
  run(.1)
  assert.ok(member(s,'tank').standing)
  dig(a,vec(5.5,0,0),19)
  run(.1)
  assert.ok(!member(s,'leg1').footed&&!member(s,'leg3').footed)
  assert.ok(!member(s,'tank').standing)
  run(4)
  assert.ok(member(s,'leg0').standing||member(s,'leg2').standing||s.wrecks.size>0)
})

test('it falls to the side that it is told to fall to',async t=>{
  for(const [x,z] of [[0,1],[-1,0]]){
    const {s,run}=await yard({after(){}},[stack(0,0,7)])
    s.fell(s.list[0],vec(x,0,z))
    run(11)
    const far=[...s.wrecks].reduce((v,w)=>Math.max(v,w.p.x*x+w.p.z*z),0)
    assert.ok(far>20,`(${x},${z}) reaches ${far}`)
    s.arena.dispose()
  }
})

test('a falling stack takes the structure next to it along',async t=>{
  const {a,s,run}=await yard(t,[stack(0,0,7),{...waterTower(30,0),name:'Neighbour'}])
  s.fell(s.list[0],vec(1))
  run(12)
  const gone=s.list[1].members.filter(m=>!m.standing).length
  assert.ok(gone>=2,gone+' members of the neighbour are down')
  assert.ok(a.score.counts.structure===2)
})

test('blame: what the forces of the city break earns nothing',async t=>{
  const {a,s,run,of}=await yard(t,[stack(0,0,6),tank(16,0)])
  a.unpaid=true
  s.strike(member(s,'ring1'),5000,vec(3,11,0),vec(-1))
  s.strike(s.list[1].members[0],5000,vec(11,3,0),vec(1))
  a.unpaid=false
  run(10)
  assert.ok(of('tankRupture').length===1)
  assert.equal(a.score.total,0)
  assert.equal(a.score.counts.structure,0)
  assert.equal(a.score.counts.tankfarm,0)
})

test('hardly any bodies are left over from many structures',async t=>{
  const {a,s,run}=await yard(t,Array.from({length:20},(_,i)=>waterTower(i%5*24,Math.floor(i/5)*24)))
  for(const b of s.list){
    a.unpaid=true
    s.fell(b,vec(Math.cos(b.p.x),0,Math.sin(b.p.x)))
    run(.4)
  }
  run(8)
  assert.ok(s.wrecks.size<=64,s.wrecks.size+' pieces')
  assert.ok(s.wrecks.size>=20)
  let awake=0
  run(6)
  for(const w of s.wrecks)if(!w.resting)awake++
  assert.ok(awake<=6,awake+' of '+s.wrecks.size+' still move')
})
