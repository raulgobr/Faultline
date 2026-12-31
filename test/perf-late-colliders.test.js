import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {breakTile} from '../src/game/structure.js'
import {ID,rot,seeded,vec} from '../src/game/common.js'

await Physics.ready()

function world(t){
  const physics=new Physics()
  t.after(()=>physics.dispose())
  physics.step()
  return physics
}
const X=vec(1),from=vec(-20,1,0)
const wall=(physics,x,owner={kind:'prop'},s=vec(1,4,4),q=ID)=>physics.solid(vec(x,1,0),s,owner,q)
// Where a floor edge lies flush with the front, either of the two may answer.
const same=(a,b)=>!a&&!b||!!a&&!!b&&a.obj===b.obj&&a.tile===b.tile&&
  Math.abs(a.dist-b.dist)<1e-4&&a.normal.distanceTo(b.normal)<1e-3

test('A ray meets a wall made after the last step without another solver step',t=>{
  const physics=world(t),{steps}=physics,obj={kind:'prop'}
  wall(physics,0,obj,vec(1,4,4),rot(0,.5,0))
  const hit=physics.ray(from,X,60),cover=physics.responseRay(from,X,60)
  assert.ok(hit?.obj===obj&&cover?.obj===obj)
  assert.equal(physics.steps,steps)
  physics.sync()
  assert.equal(physics.steps,steps+1)
  assert.ok(same(hit,physics.ray(from,X,60)))
  assert.ok(Math.abs(cover.dist-hit.dist)<1e-5)
})

test('The nearest of old and new walls wins, and one that is gone stops nothing',t=>{
  const physics=world(t),near={kind:'prop'},middle={kind:'prop'},far={kind:'prop'}
  const old=wall(physics,0,middle)
  physics.step()
  const behind=wall(physics,8,far)
  assert.ok(physics.ray(from,X,60).obj===middle)
  const front=wall(physics,-8,near)
  assert.ok(physics.ray(from,X,60).obj===near)
  assert.ok(!physics.ray(from,X,10)&&!physics.ray(from,vec(0,1,0),60))
  physics.release(front)
  assert.ok(physics.ray(from,X,60).obj===middle)
  physics.release(old)
  assert.ok(physics.ray(from,X,60).obj===far)
  physics.release(behind)
  assert.ok(!physics.ray(from,X,60))
  assert.equal(physics.late.count,0)
})

test('A new vehicle is left out of its own ray, and so is a parked one of every ray',t=>{
  const physics=world(t)
  const car=x=>({kind:'cab',vehicle:true,p:vec(x,1,0),q:ID.clone(),s:vec(2,1.4,4.6),parts:[],hulls:[{p:vec(),q:ID,s:vec(2,1.4,4.6)}]})
  const first=car(-6),second=car(4)
  physics.attach(first,true)
  physics.attach(second)
  assert.ok(physics.ray(from,X,60).obj===first)
  assert.ok(physics.ray(from,X,60,first).obj===second)
  assert.ok(physics.responseRay(from,X,60,first).obj===second)
  first.body.setEnabled(false)
  assert.ok(physics.ray(from,X,60).obj===second)
  physics.driven=second
  assert.ok(!physics.ray(from,X,60,first))
  physics.driven=null
  physics.remove(second)
  assert.ok(!physics.ray(from,X,60))
})

test('Rubble waits for the next step as before, and rough rays do not look for new walls',t=>{
  const physics=world(t),{steps}=physics
  physics.attach({kind:'rubble',rubble:true,mass:2,p:vec(-9,1,0),q:ID.clone(),s:vec(2,2,2),parts:[]})
  assert.ok(!physics.ray(from,X,60,null,true))
  wall(physics,0)
  assert.ok(!physics.ray(from,X,60,null,true,true))
  assert.ok(physics.ray(from,X,60,null,true))
  assert.equal(physics.steps,steps)
  physics.step()
  assert.ok(physics.ray(from,X,60,null,true).obj.rubble)
})

test('A new wall stops the player at once, and one across the city costs him no solver step',t=>{
  const physics=world(t),eye=vec(0,1.7,0)
  physics.move(eye,vec(0,-.01,0))
  const {steps}=physics
  physics.solid(vec(60,1,0),vec(1,4,4),{kind:'prop'})
  for(let i=0;i<20;i++)physics.move(eye,vec(.02,0,0))
  assert.equal(physics.steps,steps)
  physics.solid(vec(1.6,1,0),vec(1,4,4),{kind:'prop'})
  for(let i=0;i<40;i++)physics.move(eye,vec(.05,0,0))
  assert.equal(physics.steps,steps+1)
  assert.ok(eye.x>.4&&eye.x<.8)
})

test('Rays through a freshly broken tower find the same bays before and after a step',t=>{
  const arena=new Arena()
  t.after(()=>arena.dispose())
  const {physics}=arena,b=arena.city.towers.find(b=>b.rows.length>12),rng=seeded(77)
  physics.sync()
  for(let k=0;k<60;k++){
    const row=b.rows[3+Math.floor(rng()*8)],tile=row.tiles[Math.floor(rng()*row.tiles.length)]
    if(tile.alive)breakTile(row,tile)
  }
  physics.rebuild(b)
  const {steps}=physics,rays=Array.from({length:400},()=>{
    const angle=rng()*Math.PI*2,at=vec(b.x+Math.cos(angle)*40,4+rng()*44,b.z+Math.sin(angle)*40)
    return [at,vec(b.x+(rng()-.5)*b.w,4+rng()*44,b.z+(rng()-.5)*b.d).sub(at).normalize()]
  })
  const before=rays.map(([at,dir])=>physics.ray(at,dir,90))
  assert.equal(physics.steps,steps)
  physics.sync()
  assert.equal(physics.steps,steps+1)
  assert.ok(before.filter(h=>h?.obj===b).length>200)
  rays.forEach(([at,dir],i)=>assert.ok(same(before[i],physics.ray(at,dir,90))))
})
