import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/game/physics.js'
import {vec,part,MAT} from '../src/game/common.js'

await Physics.ready()
function world(t){
  const physics=new Physics()
  t.after(()=>physics.dispose())
  return physics
}

test('a long walk over jointed slabs never catches on a seam',t=>{
  const physics=world(t)
  for(let i=0;i<40;i++)physics.solid(vec(0,.06,-i*6),vec(12,.12,6),{kind:'bridge'})
  const eye=vec(1.8,1.79,0)
  for(let i=0;i<600;i++)physics.move(eye,vec(0,-.055,-.33))
  assert.ok(Math.abs(eye.z+198)<.05)
  assert.ok(eye.y>1.77&&eye.y<1.81)
})

test('a diagonal sprint slides along a wall at full tangential speed',t=>{
  const physics=world(t),eye=vec(0,1.67,-2)
  physics.solid(vec(0,3,-3),vec(60,6,.4),{kind:'tower'})
  for(let i=0;i<100;i++)physics.move(eye,vec(.17,-.01,-.17))
  assert.ok(Math.abs(eye.x-17)<.05)
  assert.ok(eye.z> -2.45&&eye.z< -2.35)
})

test('fast flight cannot pass through a thin wall',t=>{
  for(const speed of [.5,1.4,4]){
    const physics=world(t),eye=vec(0,20,0)
    physics.solid(vec(0,20,-10.13),vec(20,20,.12),{kind:'tower'})
    for(let i=0;i<60;i++)physics.move(eye,vec(0,0,-speed))
    assert.ok(eye.z> -9.75,'crossed at '+speed+' m per tick')
  }
})

test('steps up to knee height are climbed, a higher ledge stops the player',t=>{
  const physics=world(t)
  for(let i=0;i<6;i++)physics.solid(vec(5+i*.45,.15+i*.15,0),vec(8,.3+i*.3,8),{kind:'ruin'})
  physics.solid(vec(5,.3,30),vec(8,.6,8),{kind:'ruin'})
  const low=vec(-1,1.67,0),high=vec(-1,1.67,30)
  for(let i=0;i<150;i++){
    physics.move(low,vec(.06,-.02,0))
    physics.move(high,vec(.06,-.02,0))
  }
  assert.ok(low.y>3.4)
  assert.ok(high.x<.7&&high.y<1.7)
})

test('a ray names the exact member it struck on a merged tower mesh',t=>{
  const physics=world(t)
  const tile={alive:true,p:vec(0,2,0),parts:[]}
  const post=(x,w)=>part(x,2,0,w,3.2,.5,0x888888,MAT.CONCRETE)
  tile.parts=[post(-2,.5),post(0,.2),post(2,.5)]
  tile.slab=part(0,3.9,0,5,.2,5,0x888888,MAT.CONCRETE)
  const b={kind:'tower',x:0,z:0,w:5,d:5,dx:5,dz:5,nx:1,nz:1,crown:[],rows:[{f:0,scar:0,slab:tile.slab,tiles:[tile]}]}
  physics.rebuild(b)
  for(const item of tile.parts){
    const hit=physics.ray(vec(item.p.x,2,9),vec(0,0,-1))
    assert.ok(hit.part===item)
  }
  assert.ok(physics.ray(vec(1,9,1),vec(0,-1,0)).part===tile.slab)
})

test('new colliders answer a ray before the next step and no body is disturbed',t=>{
  const physics=world(t)
  const box={kind:'rubble',rubble:true,p:vec(0,3,0),s:vec(1,1,1),q:vec().constructor&&undefined,mass:1}
  box.q={x:0,y:0,z:0,w:1,clone(){return {...this}}}
  physics.attach(box)
  box.body.setLinvel(vec(1,2,3),true)
  physics.solid(vec(20,5,0),vec(2,10,2),{kind:'tower'})
  const hit=physics.ray(vec(20,30,0),vec(0,-1,0))
  assert.ok(Math.abs(hit.dist-20)<1e-3)
  const p=box.body.translation(),v=box.body.linvel()
  assert.deepEqual([p.x,p.y,p.z,v.x,v.y,v.z],[0,3,0,1,2,3])
})
