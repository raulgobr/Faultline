import {test} from 'node:test'
import assert from 'node:assert/strict'
import {rot,vec} from '../src/game/common.js'
import {driveUnit} from '../src/game/dispatch.js'
import {goOut} from '../src/game/medic-way.js'
import {crossingRoom} from '../src/game/road-course.js'

// An ambulance that the water has carried off was given a way home while it still
// lay loose in the street. Its speed came to thousands of metres a second, and
// looking for people along such a way froze the game for good.
const swept=()=>({kind:'ambulance',dislodged:true,p:vec(4,.9,30),v:vec(),q:rot(0,0),s:vec(2.2,2.6,6.4),speed:0,
  route:{travel:0,length:400,lead:0,brake:7.5}})

test('a vehicle that was swept off its way does not go on along its route',()=>{
  const u=swept(),before=u.p.clone()
  driveUnit({craters:null,trafficGrid:null},u,1/60)
  assert.ok(u.route===null)
  assert.ok(u.p.equals(before)&&u.speed===0)
})

test('it gets no way home either',()=>{
  const u={...swept(),route:null}
  assert.ok(goOut({bridges:[],areas:[]},u)===false)
  assert.ok(u.route===null&&!u.leaving)
})

test('however fast something is, a driver looks for people on a few tiles only',()=>{
  let asked=0
  const bins={size:1,get(){asked++}},slant=Math.SQRT1_2
  const look=velocity=>{
    asked=0
    crossingRoom({p:vec(),s:vec(2,1.6,4.6),velocity,axis:0,turn:null},bins,slant,slant,7.5)
    return asked
  }
  const usual=look(14)
  assert.ok(usual>0&&usual<40,`${usual} tiles at 50 km/h`)
  assert.ok(look(300)<600,`${asked} tiles at 300 m/s`)
})
