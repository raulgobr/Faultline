import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stepSize as dt} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {inWorld,limitToWorld} from '../src/game/world.js'

const input={held:()=>false,stickX:0,stickY:0}
// As Physics.move() in the open air: free way, and nobody gets past the edge of the world.
const open={physics:{move(eye,delta){limitToWorld(eye.add(delta),1);return false}}}
// The world is wider in some places than in others: its edge on the way out from the middle.
function edgeAt(axis,out){
  const p={x:0,z:0}
  while(inWorld(p.x,p.z))p[axis]+=Math.sign(out)
  return limitToWorld(p)[axis]
}

// An aircraft may fly on for 130 metres over the open water, see pilot-air-tools.js.
test('whoever leaves an aircraft beyond the edge of the world is not flung across the city',()=>{
  for(const [axis,out] of [['x',-120],['x',120],['z',-120],['z',120]]){
    const player=new Player(),edge=edgeAt(axis,out)
    player.eye.set(0,200,0)
    player.eye[axis]=edge+out
    player.flying=player.gliding=true
    player.velocity.set(0,3,0)
    for(let i=0;i<60;i++){
      player.move(dt,input,open)
      assert.ok(player.velocity.length()<60,`${axis} ${edge}: ${player.velocity.length().toFixed(0)} m/s after ${i+1} steps`)
    }
    assert.ok(Math.abs(player.eye[axis]-edge)<40,`${axis} ${edge}: ended ${Math.abs(player.eye[axis]-edge).toFixed(0)} m inside`)
  }
})
