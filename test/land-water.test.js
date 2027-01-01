import {test} from 'node:test'
import assert from 'node:assert/strict'
import {heightAt} from '../src/game/terrain.js'
import {openWater} from '../src/game/landing-course.js'
import {NATURE,ROOMS,WATER,flatAt,onLand} from '../src/game/world.js'
import {LAUNCH,MOTORBOAT,harbour,moveTo,outline,speedOf} from './helpers/harbour.js'

const NORTHWARD=Math.PI/2,WESTWARD=Math.PI
const south=ROOMS.reduce((a,b)=>b.bottom>a.bottom?b:a)

test('a motor boat goes through under the arches of a causeway',t=>{
  const {run,board,player}=harbour(t),boat=board(MOTORBOAT)
  moveTo(boat,887,-120,NORTHWARD)
  run(9,'W ShiftLeft')
  assert.ok(boat.p.z<-190,`stopped at ${boat.p.z}`)
  assert.ok(player.craft?.hp>player.craft?.maxHp*.95,'scraped along the piers')
})

test('a launch is too high for them, and a pier stops the motor boat as well',t=>{
  const {run,board}=harbour(t),launch=board(LAUNCH)
  moveTo(launch,887,-118,NORTHWARD)
  run(9,'W ShiftLeft')
  assert.ok(launch.p.z>-160,`the launch went through to ${launch.p.z}`)
})

test('the bed of a natural shore stops a boat before it is on dry land',t=>{
  const {run,board}=harbour(t),boat=board(MOTORBOAT)
  moveTo(boat,-285,-690,WESTWARD)
  let highest=-Infinity,least=0
  run(12,'W ShiftLeft',()=>{
    least=Math.min(least,boat.p.x)
    for(const [x,z] of outline(boat))if(!flatAt(x,z)&&z<NATURE.bottom)highest=Math.max(highest,heightAt(x,z))
  })
  assert.ok(least<-300,`it never got there: ${least}`)
  assert.ok(highest<WATER+.9,`the keel went over ground at ${highest}`)
  assert.ok(speedOf(boat)<4)
})

test('the open sea behind the runways ends softly and turns a boat back',t=>{
  const {run,board}=harbour(t),boat=board(MOTORBOAT)
  moveTo(boat,100,south.bottom-70,-NORTHWARD)
  let most=0,jump=0,last=boat.p.z
  run(14,'W ShiftLeft',()=>{
    most=Math.max(most,boat.p.z)
    jump=Math.max(jump,Math.abs(boat.p.z-last))
    last=boat.p.z
  })
  assert.ok(most>south.bottom-30&&most<south.bottom+1,`got to ${most}`)
  assert.ok(jump<1,`moved ${jump} m in one step`)
  assert.ok(-Math.sin(boat.yaw)<.3,'still heading out')
})

test('landing craft keep their distance from a natural shore too',()=>{
  // Along this line the strait meets the open country in the west.
  let shore=0
  for(let x=-300;x>-420&&!shore;x--)if(onLand(x,-700))shore=x
  assert.ok(shore<-300&&!flatAt(shore,-700))
  assert.ok(onLand(shore+10,-700,-18)&&!onLand(shore+30,-700,-18))
  assert.ok(!openWater(shore+10,-700)&&openWater(shore+34,-700))
})
