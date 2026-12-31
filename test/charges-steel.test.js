import test from 'node:test'
import assert from 'node:assert/strict'
import {quat} from '../src/game/common.js'
import {SLOT,createCharges} from '../src/game/charges.js'
import {normalOf} from '../src/game/charges-hold.js'
import {vec,waterTower,yard} from '../tools/steel-yard.mjs'
import {seat} from '../src/game/train-run.js'
import {demolition,dt} from './helpers/charges.js'

// A tank on four legs in an empty yard, three of which have to stand, and a
// player with the charges in hand.
async function steel(t){
  const made=await yard(t,[waterTower(0,0)]),{a,s,run}=made
  const player={weapon:SLOT,craft:null,eye:vec(0,1.67,20),dir:vec(0,0,-1),velocity:vec()}
  const charges=a.charges=createCharges(a,player)
  a.systems.push(charges)
  const click=(eye,at)=>{
    const hand={origin:player.eye.copy(eye),dir:player.dir.subVectors(at,eye).normalize(),weapon:SLOT}
    run(1/60,{...hand,fire:true})
    run(.25,hand)
    return charges.list.at(-1)
  }
  return {...made,charges,click,member:id=>s.list[0].ids.get(id)}
}

test('on steel a charge cuts the member it sits on, and the rest comes down on that side',async t=>{
  const {s,charges,click,member,run}=await steel(t)
  for(const [z,id] of [[-4,'leg1'],[4,'leg3']]){
    const c=click(vec(6.6,1.7,z),vec(4,1.5,z))
    assert.ok(c.hold?.obj===member(id),id)
    assert.ok(normalOf(c,vec()).x>.99)
  }
  charges.fire()
  run(.5)
  assert.ok(!member('leg1').standing)
  assert.ok(member('leg3').standing&&member('tank').standing,'three legs carry the tank')
  run(.3)
  assert.ok(!member('leg3').standing&&!member('tank').standing)
  // A charge cuts its own leg and no other. What the tank hits on its way down is
  // another matter: it knocks the head off a leg that is left, see `struck` in
  // steelwork-damage.js.
  assert.ok(member('leg0').standing&&member('leg2').standing)
  run(5)
  const tank=[...s.wrecks].reduce((x,y)=>x.mass>y.mass?x:y)
  assert.ok(tank.p.x>1&&tank.p.y<10,`the tank lies at ${tank.p.x.toFixed(1)}, height ${tank.p.y.toFixed(1)}`)
  assert.equal(charges.list.length,0)
})

test('two charges on the legs at the water bring a quay crane down, one does not',()=>{
  const run=demolition({areas:['docks']}),{arena,charges,click,live}=run
  const crane=arena.structures.list.find(s=>s.ids.has('seaN')&&s.ids.has('landN')),part=id=>crane.ids.get(id)
  const set=(id,side)=>{
    // The beam between the wheels, from the side of the land.
    const at=vec(crane.p.x,crane.p.y+1.6,crane.p.z+side*8.6),c=click(at.clone().add(vec(-3.6,.2,0)),at)
    assert.ok(c.hold?.obj===part(id),`${id}: ${c.hold?.obj?.id}`)
  }
  set('seaN',-1)
  charges.fire()
  live(60)
  assert.ok(!part('seaN').standing&&part('girder').standing,'three legs carry it')
  const top=part('girder').p.clone()
  set('seaS',1)
  charges.fire()
  live(60)
  assert.ok(!part('seaS').standing&&!part('girder').standing)
  // Five hundred tonnes tip over the edge of the quay. That takes ten seconds.
  const height=()=>part('girder').wreck?.p.y??0
  for(let i=0;i<16&&height()>top.y-8;i++)live(60)
  assert.ok(height()<=top.y-8,`the girder hangs at ${height().toFixed(0)} m`)
  arena.dispose()
})

test('a charge stays on the stump of a leg, or goes down with what was cut off',async t=>{
  const {s,charges,click,member,run}=await steel(t),leg=member('leg1')
  const low=click(vec(6.6,1.7,-4),vec(4,1.5,-4)),high=click(vec(6.6,12,-4),vec(4,12,-4)),under=click(vec(0,12,0),vec(0,14,0))
  const was=new Map([low,high,under].map(c=>[c,c.p.clone()]))
  assert.ok(under.hold?.obj===member('tank'))
  // The tower stands at the origin and is not turned, so its frame is the world.
  const strays=c=>{
    const w=c.hold.obj.wreck,at=c.p.clone().sub(w.p).applyQuaternion(quat().copy(w.q).invert()).add(w.com)
    return at.distanceTo(was.get(c))
  }
  s.strike(leg,500,vec(4,7,-4),vec(-1))
  run(1)
  assert.ok(low.hold?.obj===leg.stump&&low.p.distanceTo(was.get(low))<1e-3,'on the stump')
  assert.ok(high.hold?.obj===member('leg1')&&high.p.distanceTo(was.get(high))>.3,'on the way down')
  assert.ok(strays(high)<.02,`${strays(high).toFixed(3)} m off its place`)
  s.strike(member('leg3'),500,vec(4,6,4),vec(-1))
  // It tips slowly at first.
  for(let i=0;i<20&&under.p.distanceTo(was.get(under))<=.5;i++)run(.25)
  assert.ok(under.hold?.obj.wreck&&under.p.distanceTo(was.get(under))>.5,'the tank takes it along')
  assert.ok(strays(under)<.02,`${strays(under).toFixed(3)} m off its place`)
  assert.equal(charges.list.length,3)
})

test('on a railway car it rides along, and its blow throws the car off the rails',()=>{
  const run=demolition({areas:['rail']}),{arena,charges,live}=run,line=arena.train,[rake]=line.rakes,[car]=rake.cars
  const side=vec(1).applyQuaternion(car.q),c=run.click(car.p.clone().addScaledVector(side,car.s.x/2+2.5),car.p)
  assert.ok(c.hold?.obj===car)
  const local=()=>c.p.clone().sub(car.p).applyQuaternion(quat().copy(car.q).invert()),was=local(),from=car.p.clone()
  for(let i=0;i<40&&car.p.distanceTo(from)<4;i++)live(15)
  assert.ok(car.p.distanceTo(from)>=4,'the train has left')
  assert.ok(local().distanceTo(was)<.3,'at most one step behind')
  // Between two steps the car is drawn a little behind, and the charge on it.
  const late=.75*dt,p=vec(),q=quat()
  let shown=null
  run.player.weapon=0
  charges.draw({eye:car.p,visible:()=>true,model:a=>a,tracks:{follow:()=>0},moving:{place:(parts,at)=>{shown=at.clone()}}},{alpha:.25},false)
  seat(rake.s-rake.v*late,car.roll,p,q)
  assert.ok(rake.v>1&&shown.distanceTo(c.hold.p.clone().applyQuaternion(q).add(p))<.02)
  charges.fire()
  live(30)
  // The couplings pull at the next car, which may follow it.
  assert.ok(!car.rail&&car.body.isDynamic()&&line.derailed>0&&line.derailed<4)
  arena.dispose()
})
