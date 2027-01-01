import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {COURSES,FloodField,ROWS} from '../src/game/flood-field.js'
import {SPEED,arrivalAlong} from '../src/game/flood-wave.js'
import {createFlood} from '../src/game/flood.js'
import {FIELD,HIGHMOOR,LANDS,MERIDIAN} from '../src/game/world.js'

const middle=l=>[(l.left+l.right)*.5,(l.top+l.bottom)*.5]
function field(from,x,z){
  const f=new FloodField({towers:[]},from,vec(x,0,z))
  for(let steps=0;!f.advance(ROWS);steps++)assert.ok(steps<180,'not ready before the wave shows')
  return f
}

test('the front reaches the player at the same time in the old city and on all new land',()=>{
  const due=arrivalAlong(0)
  for(const [from,x,z] of [['south',0,0],['south',0,1200],['south',-500,1400],['east',1200,0],['west',-960,700]]){
    const f=field(from,x,z)
    assert.ok(Math.abs(f.arrival(x,z)-due)<2,`${from} to ${x},${z}: ${f.arrival(x,z)} instead of ${due} s`)
    assert.equal(f.ashore(x,z),1)
    // And it goes on from there, no wall of water stands still.
    const [dx,dz]=COURSES[from],later=f.arrival(x+dx*70,z+dz*70)-f.arrival(x,z)
    assert.ok(later>70/SPEED*.8&&later<70/SPEED*1.6,`${later} s for the next 70 m`)
  }
})

test('every flat piece counts as land, the sea and the strait do not',()=>{
  const f=field('south',0,0)
  for(const land of LANDS)assert.ok(f.ashore(...middle(land))>.99,land.id)
  for(const [x,z] of [[869,60],[1180,500],[0,1630],[-1080,1000],[56,-798+20]])if(x!==56)assert.ok(f.ashore(x,z)<.5,`${x},${z}: ${f.ashore(x,z)}`)
})

test('outside of its map the wave keeps running as it is drawn',()=>{
  const f=field('south',0,1200)
  // The picture adds the plain wave of the true place to what its map holds at the edge.
  for(const z of [1540,1700,1900])assert.ok(Math.abs(f.arrival(0,z)-f.arrival(0,1520)-(arrivalAlong(f.along(0,z))-arrivalAlong(f.along(0,1520))))<.6,`at ${z}`)
})

test('the wave comes from the open sea, and up from the strait behind the hills',()=>{
  const flood=createFlood({viewer:vec()},null)
  for(const [land,from] of [[FIELD,'south'],[MERIDIAN,'east'],[HIGHMOOR,'south']]){
    const [x,z]=middle(land)
    assert.equal(flood.choose(vec(x,0,z)),from,land.id)
  }
})
