import test from 'node:test'
import assert from 'node:assert/strict'
import {bossRun,vec} from './helpers/boss.js'
import {bossEffects} from '../src/game/effects-boss.js'
import {Effects} from '../src/game/effects.js'

// How strongly the cone of its search light shows in the air for somebody at `eye`.
function cone({arena},look,eye){
  const fx=new Effects(),{glow}=fx,add=glow.add.bind(glow)
  let shine=0
  glow.add=(shape,...rest)=>{
    if(shape==='cone')shine=rest.at(-1)
    return add(shape,...rest)
  }
  Object.assign(fx,{eye,lit:{add(){}}})
  bossEffects.draw(fx,arena,{eye,look})
  return shine
}

test('the search light shows as a beam at night, but never as a disc before the eyes it points at',t=>{
  const run=bossRun(t,{x:0,z:110}),{player,boss}=run
  run.ashore(0,-40,Math.PI)
  run.step(3)
  const {head}=boss.model,way=vec(0,0,-1).applyQuaternion(head.q)
  assert.ok(way.dot(player.eye.clone().sub(head.p).normalize())>.99,'it looks at the player')
  const far=head.p.clone().addScaledVector(way,175),beside=head.p.clone().addScaledVector(way,60).add(vec(45,0,0))
  for(const eye of [player.eye.clone(),far,beside])assert.equal(cone(run,'day',eye),0,'nobody sees a beam in daylight')
  assert.equal(cone(run,'night',player.eye.clone()),0,'in the beam')
  assert.equal(cone(run,'night',far),0,'beyond its end')
  assert.ok(cone(run,'night',beside)>.05,'from the side')
})
