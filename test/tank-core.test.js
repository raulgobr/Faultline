import {test} from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-simd-compat'
import {tankRun} from './helpers/tank.js'
import {board,alight,nearest,strikeCraft,shotAt} from '../src/game/pilot.js'
import {canStand,destination,relocate} from '../src/game/navigation.js'
import {cover} from '../src/game/spawn-sight.js'
import {vec,rot,ID} from '../src/game/common.js'

const outside=(p,u)=>{
  const local=p.clone().sub(u.p).applyQuaternion(u.q.clone().invert())
  return Math.max(Math.abs(local.x)-u.s.x*.5,Math.abs(local.z)-u.s.z*.5,Math.abs(local.y)-u.s.y*.5)
}

test('Z enters a tank within five metres and leaves the player standing beside it',t=>{
  const run=tankRun(t,{x:0,z:100}),{arena,player,tank}=run
  run.beside(5.6)
  assert.equal(nearest(arena,player),null)
  assert.equal(board(arena,player),false)
  run.beside(4.4)
  arena.time+=1
  const near=nearest(arena,player)
  assert.ok(near.obj===tank)
  assert.equal(near.name,'Battle tank')
  player.action('KeyZ',arena,{notify(){}},null)
  assert.ok(player.craft.obj===tank)
  assert.ok(arena.physics.driven===tank)
  run.step(.5)
  assert.ok(outside(player.eye,tank)<0,'the seat is inside the hull')
  strikeCraft(arena,player,480,tank.p)
  player.action('KeyZ',arena,{notify(){}},null)
  assert.equal(player.craft,null)
  assert.ok(!arena.physics.driven)
  assert.ok(outside(player.eye,tank)>.2)
  assert.ok(canStand(arena,player.eye))
  assert.ok(player.grounded&&!player.flying)
  assert.ok(Math.abs(tank.hp-120)<1,'half of it is gone for the parked tank as well: '+tank.hp)
  // It is an ordinary object again, and can be entered once more.
  run.step(1)
  assert.ok(tank.body&&!tank.wrecked)
  assert.equal(board(arena,player),true)
  assert.ok(Math.abs(player.craft.hp-480)<3)
})

test('nobody gets out into a wall, the river or thin air',t=>{
  const run=tankRun(t,{x:0,z:100}),{arena,player,tank}=run
  const b=arena.city.towers.find(b=>Math.abs(b.x+28)<1&&Math.abs(b.z-84)<1)
  const west=b.x-b.w*.5-tank.s.x*.5-.25,south=b.z+b.d*.5+tank.s.x*.5+.25
  const places=[
    // The driver's door against a wall, then the other one, then the bow.
    [west,b.z,Math.PI],[west,b.z,0],[b.x,south,Math.PI/2],[b.x,south,-Math.PI/2],[b.x,b.z+b.d*.5+tank.s.z*.5+.3,0],
    // At the edge of the quay, on both sides.
    [0,223.5,Math.PI/2],[0,223.5,-Math.PI/2]
  ]
  for(const [x,z,yaw] of places){
    tank.body.setTranslation(vec(x,tank.s.y*.5+.2,z),true)
    tank.body.setRotation(rot(0,yaw),true)
    tank.p.set(x,tank.s.y*.5+.2,z)
    tank.q.copy(rot(0,yaw))
    arena.physics.sync()
    player.eye.copy(tank.p).y+=2.5
    assert.equal(board(arena,player),true)
    assert.equal(alight(arena,player),true)
    const where=[x,z,yaw].map(v=>+v.toFixed(2)).join(' ')
    assert.ok(canStand(arena,player.eye),'stuck at '+where)
    assert.ok(player.grounded,'in the air at '+where)
    const floor=arena.physics.ray(player.eye,vec(0,-1),3,null,false)
    assert.ok(floor&&floor.p.y>0,'over the water at '+where)
    const to=player.eye.clone().sub(tank.p).setY(0),far=to.length()
    const wall=arena.physics.ray(tank.p.clone().setY(player.eye.y),to.normalize(),far,tank,false)
    assert.ok(wall?.obj.kind!=='tower','through the wall at '+where)
  }
})

test('the map, R and a new run find the player on foot',t=>{
  const run=tankRun(t,{x:0,z:100}),{arena,player,tank}=run
  run.start()
  assert.ok(relocate(arena,player,destination(arena,56,-30,'street')))
  assert.equal(player.craft,null)
  assert.ok(!arena.physics.driven)
  assert.ok(Math.hypot(player.eye.x-56,player.eye.z+30)<30)
  run.start()
  // Keys of somebody on foot do nothing harmful in the seat.
  for(const key of ['KeyF','KeyE','KeyQ','Space'])player.action(key,arena,{notify(){}},null)
  assert.ok(player.craft&&!player.flying&&!arena.held)
  player.action('KeyR',arena,{notify(){}},null)
  assert.equal(player.craft,null)
  assert.ok(player.eye.distanceTo(vec(3,66,96))<2)
  assert.ok(tank.body&&!tank.wrecked)
})

test('the forces see the driven tank, hit it, and the player survives its end',t=>{
  const run=tankRun(t,{x:0,z:100}),{arena,player,tank,response}=run
  const from=vec(0,1.6,60),to=()=>player.eye.clone().sub(from)
  run.beside(0)
  assert.ok(cover(arena,from,tank.p.clone().sub(from).normalize(),60)?.obj===tank,'a parked tank is cover')
  run.start()
  const dir=to().normalize()
  assert.equal(cover(arena,from,dir,to().length()),null,'the driven one is the target')
  const full=player.craft.hp
  assert.equal(full,960)
  // A shell of a real enemy gun flies until it meets the hull.
  response.shots.push({p:from.clone(),v:dir.clone().multiplyScalar(112),life:2.6,heavy:true,unit:{}})
  run.step(.6)
  const shell=full-player.craft.hp
  assert.ok(shell>30&&shell<100,'one shell costs '+shell)
  assert.ok(!tank.wrecked)
  shotAt(response,{heavy:false,v:dir})
  assert.ok(full-shell-player.craft.hp<6,'a rifle round hardly counts')
  strikeCraft(arena,player,1e4,tank.p)
  assert.equal(player.craft,null)
  assert.ok(tank.wrecked||!tank.body)
  assert.ok(player.arrival>2,'a moment of protection')
  assert.ok(player.flying)
  assert.ok(player.eye.y>tank.p.y+3)
  run.step(2)
  assert.ok(!player.dead)
  assert.equal(nearest(arena,player),null,'a wreck cannot be entered')
})

test('the camera follows without ever being in a wall or under the ground',t=>{
  // Two metres from a facade, with the turret to all sides.
  const run=tankRun(t,{x:-28,z:66.6,yaw:Math.PI/2}),{arena,player,tank}=run
  const ball=new R.Ball(.16)
  const {scene,targets}=arena.physics
  run.start()
  run.step(.6)
  let closest=Infinity
  for(let i=0;i<40;i++)for(const pitch of [-.7,-.15,.1,.5]){
    run.face(i/40*Math.PI*2,pitch)
    const {eye}=run.view(),floor=arena.streetHeight(eye)
    assert.ok(eye.y>floor+.25,'under the ground')
    const inside=scene.intersectionWithShape(eye,ID,ball,undefined,undefined,undefined,undefined,
      c=>targets.get(c.handle)?.kind==='tower')
    assert.ok(!inside,'inside the wall at '+i+' '+pitch)
    assert.ok(outside(eye,tank)>0,'inside the tank at '+i+' '+pitch)
    closest=Math.min(closest,eye.distanceTo(tank.p))
  }
  assert.ok(closest<9,'it came closer for the wall: '+closest)
  // Driving along: smooth, no jumps from one picture to the next.
  run.face(Math.PI/2)
  run.keys.add('KeyW')
  run.step(1)
  let last=null,most=0
  run.step(2,()=>{
    const eye=player.craft.eye.clone()
    if(last)most=Math.max(most,eye.distanceTo(last))
    last=eye
  })
  assert.ok(most<.3,'the camera jumps by '+most)
})
