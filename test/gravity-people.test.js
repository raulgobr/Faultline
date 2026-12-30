import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {liftPeople} from '../src/game/crowd-lift.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {vec} from '../src/game/common.js'

await Physics.ready()

test('a gravity well carries people off the street and leaves distant and indoor people alone',t=>{
  const arena=new Arena('free')
  t.after(()=>arena.dispose())
  const crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  const street=vec(0,0,0)
  const near=[4,8,12].map(x=>crowd.add(vec(x,0,0)))
  const far=crowd.add(vec(48,0,0))
  arena.wells.push({p:street,age:0,life:5,nextPulse:99,pulseAt:0})
  const start=near.map(a=>a.p.y),height=near.map(()=>0),view=vec(0,30,40),dir=vec(0,-.6,-.8).normalize()
  for(let i=0;i<2/dt;i++){
    arena.step(dt,{origin:view,dir})
    crowd.step(dt,view)
    near.forEach((a,j)=>{height[j]=Math.max(height[j],a.p.y-start[j])})
  }
  assert.ok(height.every(h=>h>1.5),height.map(h=>h.toFixed(1)).join())
  assert.ok(near.every(a=>a.airborne||a.dead))
  assert.ok(!far.airborne&&far.p.y<1)
  const inside=crowd.add(vec(0,0,9))
  inside.indoor=arena.city.towers[0]
  crowd.refreshBins()
  liftPeople(crowd,street,1,dt)
  assert.ok(!inside.airborne&&!inside.v.lengthSq())
})
