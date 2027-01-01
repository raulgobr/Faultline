import test from 'node:test'
import assert from 'node:assert/strict'
import {caller,FEET} from './helpers/visitor.js'
import {gatesOf} from '../src/game/openings.js'
import {bore} from '../src/game/autocannon.js'
import {MAT,SHOT_OUT,vec} from '../src/game/common.js'

const SHOTGUN=8
const facade=tile=>tile.parts.filter(a=>a.mat>=MAT.FACADE&&a.mat<MAT.ROOF)
const wounds=tile=>tile.parts.filter(a=>a.mat===MAT.WOUND||a.pitting).length

test('an entrance keeps what was shot out of it when the building closes',t=>{
  const {arena,b,plan:{door},him}=caller(26)
  t.after(()=>arena.dispose())
  const gate=[...gatesOf(b).values()].find(g=>g.door.p.distanceTo(door.p)<.6),{tile}=gate
  assert.ok(gate.closed&&tile.parts.some(a=>a.solids),'it stands open')
  const home=him.eye.clone(),along=vec(door.dir.z,0,door.dir.x)
  const parts=gate.closed.length
  // The window beside the door, and the column behind the front.
  const aim=door.p.clone().addScaledVector(along,1.9)
  // From close by one shell would take the whole bay.
  him.eye.addScaledVector(door.dir,8)
  him.look(aim.x,aim.z,b.base+1.7)
  him.live(3,null,SHOTGUN)
  him.live(50)
  assert.ok(facade(tile).some(a=>a.glassEdge===SHOT_OUT),'the glass is out')
  const root=tile.parts.find(a=>a.pillar)
  if(root){
    const normal=door.dir.clone(),dir=normal.clone().negate()
    bore(arena,{obj:b,row:b.rows[0],tile,part:root,p:root.p.clone().addScaledVector(normal,root.s.x/2),normal},dir,.4)
  }
  const marks=wounds(tile),edges=facade(tile).map(a=>a.glassEdge)
  assert.ok(marks>0)
  // Away and back.
  him.eye.set(home.x+door.dir.x*70,home.y,home.z+door.dir.z*70)
  him.stand(40)
  assert.ok(!arena.indoors.open.some(o=>o.b===b),'closed')
  assert.ok(!tile.parts.some(a=>a.solids)&&tile.parts.length>=parts)
  assert.equal(wounds(tile),marks)
  assert.deepEqual(facade(tile).map(a=>a.glassEdge),edges)
  him.eye.copy(home)
  him.stand(40)
  assert.ok(tile.parts.some(a=>a.solids),'open again')
  assert.equal(wounds(tile),marks)
  assert.deepEqual(facade(tile).map(a=>a.glassEdge),edges)
})

test('a shop window is a way in once its glass is gone',t=>{
  const {arena,b,plan:{door},him}=caller(26)
  t.after(()=>arena.dispose())
  // The bay beside the door. A column stands in one half of it.
  const along=vec(door.dir.z,0,door.dir.x),shop=door.p.clone().addScaledVector(along,5.2)
  const tries=[-1.4,-.4,.6,1.6].map(k=>shop.clone().addScaledVector(along,k))
  const enter=()=>tries.some(p=>{
    him.eye.set(p.x+door.dir.x*2,b.base+FEET+.05,p.z+door.dir.z*2)
    him.player.velocity.set(0,0,0)
    him.stand(6)
    return him.to(p.x-door.dir.x*1.1,p.z-door.dir.z*1.1,.3,240)
  })
  assert.ok(!enter(),'the pane holds')
  him.eye.set(shop.x+door.dir.x*4,b.base+FEET+.05,shop.z+door.dir.z*4)
  him.look(shop.x,shop.z,b.base+1.7)
  him.live(3,null,SHOTGUN)
  him.live(60)
  assert.ok(enter(),'through the window')
  assert.ok(arena.inside?.tower===b)
})
