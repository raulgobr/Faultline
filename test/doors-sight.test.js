import test from 'node:test'
import assert from 'node:assert/strict'
import {caller,FEET} from './helpers/visitor.js'
import {Response} from '../src/game/response.js'
import {H,SHOT_OUT,vec} from '../src/game/common.js'
import {isPane,windowRow} from '../src/game/window-holes.js'

// A house with a patrol car across the street from its door.
function watched(t,index){
  const place=caller(index),{arena,plan:{door},him}=place
  t.after(()=>arena.dispose())
  const response=new Response(arena,him.player)
  response.units=[{kind:'patrol',hp:80,s:vec(2.1,1.45,4.9),q:null,p:door.p.clone().addScaledVector(door.dir,17).setY(.75)}]
  return {...place,response}
}

test('police in the street lose sight of somebody who goes inside',t=>{
  const {b,plan:{core},him,response}=watched(t,21)
  assert.ok(response.sighted(),'they do not even see him in the street')
  him.eye.set(core.x,b.base+H+FEET+.05,core.z)
  him.stand(60)
  assert.ok(response.arena.inside?.tower===b)
  assert.ok(!response.sighted(),'they see him through the wall')
  // The search begins as behind any other cover.
  const {time}=response.arena
  for(let t=time;t<time+4;t+=.1)response.search(t)
  assert.ok(response.searching)
})

test('a window without its glass shows him to the street again',t=>{
  const {arena,b,plan:{door},him,response}=watched(t,21),{dir}=door
  const front=a=>isPane(a)&&(a.p.x-b.x)*dir.x+(a.p.z-b.z)*dir.z>(dir.x?b.w:b.d)/2-1
  const far=a=>Math.abs(a.p.x-door.p.x)+Math.abs(a.p.z-door.p.z)
  const pane=b.rows[1].tiles.flatMap(tile=>tile.parts.filter(front)).sort((a,c)=>far(a)-far(c))[0]
  // Ribs of the front stand before some windows, so look out of all of them.
  const {count}=windowRow(b,1),windows=Array.from({length:count},(_,i)=>pane.s.x*((i+.5)/count-.5))
  const seen=()=>windows.some(k=>{
    him.eye.set(pane.p.x-dir.x*1.1+dir.z*k,b.base+H+FEET+.05,pane.p.z-dir.z*1.1-dir.x*k)
    him.player.velocity.set(0,0,0)
    him.stand(20)
    return response.sighted()
  })
  assert.ok(!seen(),'whole glass and walls hide him')
  pane.glassEdge=SHOT_OUT
  b.boreRevision=(b.boreRevision||0)+1
  arena.changed.add(b)
  assert.ok(seen(),'they do not see him through the hole')
})
