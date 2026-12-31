import test from 'node:test'
import assert from 'node:assert/strict'
import {guest,FEET} from './helpers/visitor.js'
import {breakTile} from '../src/game/structure.js'
import {H,vec} from '../src/game/common.js'

const CANNON=4

const storeyOf=(arena,b,f)=>[...arena.indoors.storeys].find(s=>s.b===b&&s.f===f)
const count=list=>list.filter(a=>!a.gone).length
// A partition of this storey that divides two rooms, whole from floor to
// ceiling and wide enough to climb through.
function partition(b,plan,f,s,him){
  const y=b.base+f*H,rooms=plan.rooms(f)
  const inside=(x,z)=>rooms.find(r=>x>r.x0+.4&&x<r.x1-.4&&z>r.z0+.4&&z<r.z1-.4)
  return s.shell.filter(a=>a.wall&&a.solid.s.y>3&&Math.max(a.solid.s.x,a.solid.s.z)>2.6).flatMap(piece=>{
    const {p,s:size}=piece.solid,out=size.x<size.z?vec(1,0,0):vec(0,0,1)
    return [-1,1].map(k=>({piece,out:out.clone().multiplyScalar(k),at:vec(p.x,y+1.3,p.z)}))
  }).find(({at,out})=>{
    const from=at.clone().addScaledVector(out,-1.2),beyond=at.clone().addScaledVector(out,1.2)
    // Free floor on both sides of it.
    return inside(from.x,from.z)&&inside(beyond.x,beyond.z)&&[from,beyond].every(p=>him.arena.physics.walker.free(vec(p.x,y+.95,p.z)))
  })
}
// Stands in front of it and looks at it.
function face(him,{at,out}){
  him.eye.set(at.x-out.x*1.2,at.y-1.3+FEET+.05,at.z-out.z*1.2)
  him.stand(4)
  him.look(at.x,at.z,at.y)
}

test('rounds open a partition wide enough to climb through, and the bay stays up',t=>{
  const {arena,b,plan,him}=guest(26,2)
  t.after(()=>arena.dispose())
  const s=storeyOf(arena,b,2),wall=partition(b,plan,2,s,him),alive=b.rows[2].tiles.filter(a=>a.alive).length
  assert.ok(wall,'a wall between two rooms')
  face(him,wall)
  const {at,out}=wall
  assert.ok(!him.to(at.x+out.x*1.2,at.z+out.z*1.2,.4,200),'closed')
  face(him,wall)
  him.live(70,i=>him.look(at.x+out.z*.35*Math.sin(i*.4),at.z+out.x*.35*Math.sin(i*.4),at.y+.6-.025*i),CANNON)
  him.live(60)
  assert.ok(him.to(at.x+out.x*1.2,at.z+out.z*1.2,.5,400),'through the hole')
  assert.equal(b.rows[2].tiles.filter(a=>a.alive).length,alive,'no bay is lost')
  assert.ok(!b.failure)
})

test('furniture can be picked up, and leaves its place',t=>{
  const {arena,b,him}=guest(21,3)
  t.after(()=>arena.dispose())
  const s=storeyOf(arena,b,3),things=s.goods.filter(a=>a.solid&&a.thing)
  assert.ok(things.length>3,'loose things with a body: '+things.length)
  const drawn=s.parts.length,rows=b.rows[3].scar
  let held=null
  for(const {solid:{p}} of things){
    him.eye.set(p.x,p.y+1.6,p.z)
    held=arena.physics.ray(him.eye,vec(0,-1,0),4,null,true)
    if(held?.fitting?.thing)break
  }
  assert.ok(held?.fitting?.thing)
  const {thing}=held.fitting
  assert.ok(arena.grab(him.eye,vec(0,-1,0)))
  assert.ok(arena.held.kind==='rubble'&&arena.held.mass<.5&&arena.held.p.distanceTo(thing.p)<1.5,'in his hands')
  him.live(12)
  assert.ok(s.gone.has(thing)&&s.parts.length<drawn,'no longer drawn in the room')
  assert.equal(b.rows[3].scar,rows)
  assert.ok(arena.grab(him.eye,vec(0,0,1)),'thrown')
  assert.ok(!arena.held)
})

test('the stairs in a broken bay and on its slab are gone, those below stay',t=>{
  const {arena,b,plan,him}=guest(26,3)
  t.after(()=>arena.dispose())
  const {core}=plan,bay=core.i*b.nz+core.j,row=b.rows[3],s=storeyOf(arena,b,3)
  const steps=f=>{
    // Straight down onto the first flight.
    const p=b.well.stairs.point(b.well.stairs.length/2,.63,b.base+f*H+2.6),hit=arena.physics.ray(p,vec(0,-1,0),2.6,null,true)
    return hit&&hit.p.y>b.base+f*H+.3
  }
  assert.ok(steps(2)&&steps(3)&&steps(4))
  breakTile(row,row.tiles[bay])
  arena.wound(b,[row.tiles[bay]],row.tiles[bay].p.clone(),'cut')
  him.live(30)
  assert.ok(!row.tiles[bay].alive&&!s.parts.some(a=>a.p.y>b.base+3*H+.4&&a.p.y<b.base+3*H+3.4&&Math.abs(a.p.x-core.x)<1&&Math.abs(a.p.z-core.z)<1))
  assert.ok(!steps(3)&&!steps(4),'nothing to step on')
  assert.ok(steps(2))
})

test('an explosion inside throws the furniture, tears walls open and leaves him standing',t=>{
  const {arena,b,him,room}=guest(21,3)
  t.after(()=>arena.dispose())
  const s=storeyOf(arena,b,3),walls=s.shell.filter(a=>a.wall).length,rubble=arena.rubble.size
  const p=vec(room.x0+1,b.base+3*H+1,room.z0+1)
  arena.blast(p,3.2)
  assert.ok(s.gone?.size>1||s.goods.some(a=>a.gone),'furniture flies')
  assert.ok(arena.rubble.size>rubble+3)
  him.live(40)
  assert.ok(s.shell.filter(a=>a.wall).length!==walls||[...b.rows[3].tiles].some(a=>!a.alive),'walls are open')
  assert.ok(Number.isFinite(him.eye.x+him.eye.y+him.eye.z)&&him.feet>b.base-.1)
  assert.ok(count(s.goods)>10,'the rest is still there')
})
