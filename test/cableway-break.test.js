import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {createSystems} from '../src/game/systems.js'
import {groundAt} from '../src/game/world.js'
import {HOLDERS} from '../src/game/cableway-build.js'

await Physics.ready()
const dt=1/60
// Hands off the tools.
const IDLE={origin:vec(300,2,-1400),dir:vec(0,0,-1)}
// The village and the mountain with their solver.
function mountain(){
  const events=[],arena=new Arena('free',(...a)=>events.push(a[0]),false,{areas:['highmoor']})
  const player={eye:vec(300,2,-1400),velocity:vec(),dir:vec(0,0,-1),yaw:0,pitch:0,flying:false,gliding:false,grounded:true,tether:null,craft:null,arrival:0}
  arena.viewer=player.eye
  createSystems(arena,player)
  const line=arena.cableway,[west,east]=line.cabins
  const run=(seconds,each)=>{for(let i=0;i<seconds*60;i++){arena.step(dt,IDLE);if(each?.()===false)return i/60}return seconds}
  // Straight to a place on the way.
  const middle=(c,k)=>{const {spans,s}=c.track;return s[spans[k].from+spans[k].to>>1]}
  const send=(c,way)=>{c.state='run';c.at=0;c.goal=1;c.dir=1;c.way=way;c.v=8;c.doors=0;c.pose(0);c.follow()}
  return {arena,player,line,west,east,run,send,middle,events}
}

test('a cut rope drops the cabin on it, which tumbles down the slope, and its rider survives',()=>{
  const {arena,player,line,west,east,run,send,middle,events}=mountain()
  send(east,middle(east,2))
  player.eye.copy(east.p)
  run(1)
  assert.ok(line.ride.cabin===east)
  const span=line.ropes.find(1,2),high=east.p.y,people=east.aboard=4
  // A few bolts on the rope, some way above the cabin.
  const i=east.hint+14,at=vec(span.track.x[i],span.track.y[i]-span.track.give[i],span.track.z[i])
  for(let n=0;n<4&&!span.torn.track;n++)line.event('blast',at,9.65,vec(0,0,-1))
  assert.ok(span.torn.track,'the rope holds')
  assert.equal(east.state,'fall')
  const wreck=east.wreck
  assert.ok(arena.rubble.has(wreck),'the solver does not know the wreck')
  let lowest=high
  run(9,()=>{if(wreck.body)lowest=Math.min(lowest,wreck.p.y)})
  assert.ok(lowest<high-10,`it fell ${(high-lowest).toFixed(1)} m`)
  assert.ok(lowest>groundAt(wreck.p.x,wreck.p.z)-3,'it fell through the ground')
  assert.ok(line.ride.cabin===null,'he still sits in the wreck')
  assert.ok(player.flying)
  assert.ok(['steelBreak','crumple'].every(kind=>events.includes(kind)))
  // The other cabin has not lost its rope.
  assert.ok(west.hanging)
  assert.ok(people>=east.aboard)
  arena.dispose?.()
})

test('a felled tower takes the ropes of both tracks along',()=>{
  const {arena,line,run,send,middle,east}=mountain()
  send(east,middle(east,2))
  const tower=arena.structures.list.find(s=>s.name===HOLDERS[2].name)
  arena.structures.fell(tower,vec(1))
  run(2)
  for(const side of [-1,1])for(const k of [1,2])assert.ok(line.ropes.broken(side,k),`rope ${side} ${k} still hangs in the air`)
  for(const side of [-1,1])assert.ok(!line.ropes.broken(side,4),'the upper section went with it')
  assert.ok(!east.hanging,'the cabin hangs from nothing')
  const chain=line.ropes.find(1,2).torn.track[0]
  run(8)
  assert.ok(chain.points.every(p=>p.y>groundAt(p.x,p.z)-.1),'a rope lies under the ground')
  assert.equal(chain.pin,null)
  arena.dispose?.()
})
