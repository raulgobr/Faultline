import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {createSystems,closeSystems,hearSystems} from '../src/game/systems.js'
import {vec} from '../src/game/common.js'
import {blame} from '../src/game/score.js'

await Physics.ready()
const STEP=1/60,north=vec(0,0,-1),LATER=60

// The wall cracks and breaks, and what would take the wave a minute comes at once: it
// meets every cell of the valley and everything that the farms have built there.
function drown(t,crack){
  const eye=vec(640,30,-1100),player=new Player(),paid=[]
  player.eye.copy(eye)
  const a=new Arena('free',(kind,p,size,dir,obj)=>{if(a?.listeners)hearSystems(a,kind,p,size,dir,obj)},false,{areas:['reservoir','goldfield']})
  a.viewer=eye
  createSystems(a,player)
  t.after(()=>{closeSystems(a);a.dispose?.()})
  const run=seconds=>{for(let i=0;i<seconds*60;i++)a.step(STEP,{origin:eye,dir:north})},r=a.reservoir,before=a.score.total
  // Who pays, for the message of a test that fails.
  a.award=function(...args){
    const had=a.score.total
    Arena.prototype.award.apply(a,args)
    if(a.score.total>had)paid.push(new Error().stack.split('\n')[2].replace(/.*\/src\//,'')+' '+(a.score.total-had))
  }
  crack(a,r)
  run(.5)
  assert.equal(r.state,'cracked')
  r.left=0
  run(1)
  assert.ok(r.field.front,'the wave runs')
  assert.ok(r.wave.built.length>10,'in its way: '+r.wave.built.length)
  r.field.front.time=LATER
  run(4)
  assert.equal(r.wave.built.length,0)
  assert.equal(!!a.unpaid,false)
  return {points:a.score.total-before,paid:paid.slice(0,12).join(', ')}
}
const holes=(a,r)=>{for(const b of r.blocks)if(b.row===2&&Math.abs(b.k)<2)a.structures.strike(b.m,1e4)}

test('what the wave breaks in the farms counts for the player who broke the wall',t=>{
  const {points}=drown(t,holes)
  assert.ok(points>2600,'points '+points)
})
test('an earthquake breaks the wall, and nobody has points for what the wave does',t=>{
  const {points,paid}=drown(t,(a,r)=>blame(a,true,()=>holes(a,r)))
  assert.equal(points,0,paid)
})
test('a wall that cracks while nobody is to blame pays nobody either',t=>{
  const {points,paid}=drown(t,(a,r)=>blame(a,true,()=>r.crack()))
  assert.equal(points,0,paid)
})
