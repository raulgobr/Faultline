import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {createUpgrades} from '../src/game/upgrades.js'
import {rot,seeded,vec} from '../src/game/common.js'

await Physics.ready()

// Whoever has bought nothing plays exactly the game that there was before upgrades.
const neutral=createUpgrades({score:{total:0}},null)
const seen=[]
// Every weapon in turn, with the same random numbers: a perk that is not quite neutral
// changes what falls where, and nothing after that is the same any more.
function play(t,perks){
  t.mock.method(Math,'random',seeded(77))
  const log=[],arena=new Arena('free',(type,p,size)=>{log.push([type,p.x,p.y,p.z,size].join(' '))})
  t.after(()=>arena.dispose())
  arena.crowd=new Crowd(arena)
  arena.perks=perks
  const origin=vec(3,66,96),dir=vec(0,0,-1).applyQuaternion(rot(-.28,-.335)),near=arena.physics.ray(origin,dir).p.addScaledVector(dir,-1.5)
  for(const [weapon,frames] of [[0,40],[1,30],[4,60],[8,20],[5,30],[2,200],[3,200]]){
    const from=weapon===5?near:origin
    for(let i=0;i<frames;i++)arena.step(dt,{origin:from,dir,weapon,fire:i<30})
  }
  const bodies=[...arena.active].slice(0,40).map(o=>[o.kind,o.p.x,o.p.y,o.p.z].join(' '))
  return {events:log.length,log:log.join('\n'),bodies:bodies.join('\n'),score:arena.score.total}
}
test('a run with every weapon and without perks',t=>{seen.push(play(t,undefined))})
test('is the same to the last digit with perks, while nothing is bought',t=>{
  const [before]=seen,after=play(t,neutral)
  assert.ok(before.events>100&&before.score>10000,'something happened: '+before.events+' events, '+before.score+' points')
  assert.equal(after.events,before.events)
  assert.equal(after.score,before.score)
  assert.ok(after.log===before.log,'every event at the same place and of the same size')
  assert.ok(after.bodies===before.bodies,'every body at the same place')
})

// The tests of the weapons as they are, in arenas that all have these perks.
Arena.prototype.perks=neutral
for(const name of ['melee','tank-gun','shotgun','impulse-roof','meteor-roof'])await import(`./${name}.test.js`)
