import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stepSize as dt} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {HARBOR,limitToLand} from '../src/game/world.js'

const input={held:()=>false,stickX:0,stickY:0}
// As Physics.move() in the open air: free way, and nobody gets past the edge of the world.
const open={physics:{move(eye,delta){limitToLand(eye.add(delta),HARBOR,1);return false}}}

// An aircraft may fly on for 130 metres over the open water, see pilot-air-tools.js.
test('whoever leaves an aircraft beyond the edge of the world is not flung across the city',()=>{
  for(const [axis,edge,out] of [['x',HARBOR.left,-120],['x',HARBOR.right,120],['z',HARBOR.top,-120],['z',HARBOR.bottom,120]]){
    const player=new Player()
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
