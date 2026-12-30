import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Crowd} from '../src/game/crowd.js'
import {Score} from '../src/game/score.js'
import {RING} from '../src/game/crowd-blast.js'
import {vec} from '../src/game/common.js'

const dt=1/60,lethal=8
// A bare street without buildings. `wall` stands in for solid cover.
function street(){
  const score=new Score('free'),state={wall:()=>false}
  const arena={city:{towers:[],props:[]},projectiles:[],wells:[],cars:[],score,
    physics:{ray:(origin)=>state.wall(origin)?{dist:.5,normal:vec(0,1,0)}:null},
    response:{units:[],shots:[]},emit(){}}
  const crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  const blast=vec(3,1,3)
  const at=(d,role='civilian')=>crowd.add(vec(blast.x+d,.02,blast.z),role)
  const run=seconds=>{for(let i=0;i<seconds/dt;i++)crowd.step(dt,vec(0,20,0))}
  return {crowd,score,state,blast,at,run}
}

test('a blast kills, injures, knocks over and spares people by distance',()=>{
  const {crowd,score,blast,at,run}=street()
  const direct=at(5),thrown=at(9),toppled=at(13),clear=at(lethal*RING+1)
  assert.equal(crowd.impact(blast,lethal),1)
  assert.ok(direct.dead)
  assert.ok(!thrown.dead&&thrown.injury?.down&&thrown.airborne)
  assert.ok(thrown.v.x>1&&thrown.v.y>1,'thrown away from the blast')
  assert.ok(!toppled.dead&&!toppled.injury&&toppled.down>0)
  assert.ok(!clear.injury&&!clear.down&&!clear.recover)
  assert.equal(score.injured,1)
  assert.equal(score.fatalities.civilian,1)
  const start=thrown.p.x
  run(1.2)
  assert.ok(!thrown.airborne&&thrown.p.x>start+.5,'lands further out')
  run(9)
  assert.ok(!thrown.dead&&!thrown.injury&&!toppled.down,'both get up again')
  assert.equal(score.injured,0)
  assert.equal(score.fatalities.civilian,1)
})

test('solid cover shields from a near miss and responders keep their feet',()=>{
  const {crowd,state,blast,at}=street()
  const officer=at(13,'patrol'),sheltered=at(-9)
  state.wall=origin=>origin.x<blast.x
  crowd.impact(blast,lethal)
  assert.ok(!sheltered.injury&&!sheltered.airborne)
  assert.ok(!officer.down&&officer.recover>0)
})
