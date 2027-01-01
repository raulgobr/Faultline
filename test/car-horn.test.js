import test from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/game/physics.js'
import {SirenLane} from '../src/game/siren-lane.js'
import {useHorn} from '../src/game/car-horn.js'
import {streetAt,streetCount} from '../src/game/road-course.js'
import {board} from '../src/game/pilot.js'
import {PITCH,SIDE,rot,vec} from '../src/game/common.js'
import {atTheWheel,stand,town} from './helpers/wheels.js'

await Physics.ready()

// `keys` says in which steps the key is down.
function press(kind,keys){
  const arena={time:0,sent:0,emit(name){assert.equal(name,'horn');this.sent++}},craft={obj:{kind,p:vec()}},siren=[]
  for(const held of keys){
    arena.time+=.1
    useHorn(arena,craft,held)
    siren.push(!!craft.siren)
  }
  return {siren,sent:arena.sent}
}
const down=n=>Array(n).fill(true),up=n=>Array(n).fill(false)

test('the right button honks, and once more every moment while it is held',()=>{
  assert.equal(press('car',up(5)).sent,0)
  assert.equal(press('van',[...down(2),...up(3)]).sent,1)
  assert.equal(press('truck',down(13)).sent,3)
  assert.ok(!press('truck',down(13)).siren.includes(true))
})
test('one press switches the siren of a police car on, the next one off',()=>{
  for(const kind of ['patrol','engine','ambulance']){
    const {siren,sent}=press(kind,[...down(4),...up(3),...down(2),...up(1)])
    assert.deepEqual(siren,[...down(7),...up(3)])
    assert.equal(sent,0)
  }
})

const car=(axis,line,at,sign=1)=>({axis,street:streetAt(axis,line),sign,s:vec(1.9,1.5,4.6),p:axis?vec(at,.8,line*PITCH+1.82):vec(line*PITCH+1.82,.8,at)})
// Heading north, in the right lane of the street at x = PITCH.
const patrol=(extra={})=>({p:vec(PITCH+1.8,.8,20),q:rot(0,0),s:vec(2.2,1.6,5),velocity:12,...extra})
test('the street in front of the player makes room, behind him and next to it nobody does',()=>{
  const lane=new SirenLane(),grid={inBox:new Uint8Array(streetCount*streetCount*2)},room=c=>lane.edge(c)
  lane.update([],grid,patrol())
  assert.ok(room(car(0,1,-40))>1&&room(car(0,1,-40,-1))>1)
  assert.equal(room(car(0,1,60))+room(car(0,2,-40))+room(car(1,1,40)),0)
  // Nobody drives onto the junction that he is about to cross.
  assert.equal(grid.inBox[streetAt(1,0)*streetCount+streetAt(0,1)],3)
  assert.equal(grid.inBox.filter(Boolean).length,1)
  // Once it is off, or he stands across the street, everything is as before.
  for(const o of [null,patrol({q:rot(0,Math.PI/4)}),patrol({p:vec(PITCH*1.5,.8,20)})]){
    lane.update([],grid,o)
    assert.equal(room(car(0,1,-40)),0)
  }
})
test('out on the harbour roads no junction of the city is kept free',()=>{
  const lane=new SirenLane(),grid={inBox:new Uint8Array(streetCount*streetCount*2)}
  lane.update([],grid,patrol({p:vec((SIDE+3)*PITCH,.8,1.8),q:rot(0,-Math.PI/2)}))
  assert.equal(grid.inBox.filter(Boolean).length,0)
})

test('traffic moves over for the police car that the player drives, as long as its siren is on',t=>{
  const world=town(t,{response:true,traffic:true}),{arena,player,run}=world,u=arena.response.deploy('patrol',vec(3,1.7,150))
  Object.assign(u.p,{x:1.8,y:u.s.y*.5+.03,z:150})
  u.q.copy(rot(0,0))
  u.body.setTranslation(u.p,true)
  u.body.setRotation(u.q,true)
  u.offDuty=true
  for(const c of arena.cars.filter(c=>c.p.distanceTo(u.p)<14))arena.remove(c)
  stand(player,u)
  arena.time+=1
  assert.ok(board(arena,player)&&player.craft.obj===u)
  const ahead=()=>arena.cars.filter(c=>c.speed&&!c.active&&!c.axis&&c.street===streetAt(0,0)&&c.p.z<u.p.z-12&&c.p.z>u.p.z-70)
  const most=()=>Math.max(0,...ahead().map(c=>c.sway||0))
  let calm=0,moved=0
  run(1.5,'',()=>{calm=Math.max(calm,most())})
  assert.ok(ahead().length>0&&calm<.1)
  run(.1,'Second')
  assert.ok(player.craft.siren)
  run(4,'',()=>{moved=Math.max(moved,most())})
  assert.ok(moved>.5,`moved over by ${moved.toFixed(2)} m`)
  run(.1,'Second')
  assert.ok(!player.craft.siren)
})
test('an ordinary car honks',t=>{
  const world=town(t)
  atTheWheel(world)
  world.run(1,'Second')
  assert.equal(world.count('horn'),2)
  assert.ok(!world.player.craft.siren)
})
