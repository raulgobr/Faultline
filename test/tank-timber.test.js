import test from 'node:test'
import assert from 'node:assert/strict'
import {createStructures} from '../src/game/steelwork.js'
import {timberHouse} from '../src/game/areas/hills-houses.js'
import {stack} from '../tools/steel-yard.mjs'
import {tankRun} from './helpers/tank.js'

// A tank and the light structures in its way, with the real hull.
const standing=s=>s.members.filter(m=>m.standing).map(m=>m.id)
function street(t,z,def){
  const run=tankRun(t,{x:0,z}),{arena}=run
  arena.structures=createStructures(arena)
  arena.systems=[arena.structures]
  const s=arena.structures.add({name:'House',category:'structure',x:0,y:0,z:160,yaw:0,...def})
  run.start()
  run.keys.add('KeyW')
  return {...run,s}
}

test('a tank drives through a timber house and leaves a hole of its own width',t=>{
  const {tank,s,step}=street(t,190,{members:timberHouse('cottage','white').members})
  let seconds=0
  while(tank.p.z>150&&seconds<9){step(.25);seconds+=.25}
  const left=standing(s),speed=Math.hypot(tank.v.x,tank.v.z)
  assert.ok(tank.p.z<=150,`out at the back after ${seconds} s, z=${tank.p.z.toFixed(1)}`)
  assert.ok(speed>5,`hardly slowed: ${speed.toFixed(1)} m/s`)
  assert.ok(tank.hp>220,'the hull does not mind: '+tank.hp)
  assert.ok(!left.includes('inside')&&!left.includes('porch'),left.join(' '))
  // The walls at the sides were not in the way.
  assert.ok(left.includes('left')&&left.includes('right'),left.join(' '))
})

test('from a standstill it leans on a wall until that gives way, but not on a chimney',t=>{
  const {tank,arena,s,step}=street(t,170.6,{members:timberHouse('cottage','white').members})
  const chimney=arena.structures.add({...stack(0,136,3),name:'Chimney'})
  step(7)
  assert.ok(!standing(s).includes('inside'),standing(s).join(' '))
  step(4)
  assert.ok(chimney.members[0].standing&&tank.p.z>139,`the chimney holds, z=${tank.p.z.toFixed(1)}`)
})
