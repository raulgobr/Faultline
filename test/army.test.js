import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {armyScene,dt} from './helpers/army-scene.js'

test('ARMY-01 five stars bring a convoy: a carrier, then two trucks close behind it',t=>{
  const {r,run}=armyScene(t),calls=[],deploy=r.deploy.bind(r)
  r.dispatch=0
  r.deploy=(kind,...rest)=>{
    const sequence=r.convoy?.calling?r.convoy.sequence:null,u=deploy(kind,...rest)
    if(u)calls.push({kind,at:r.arena.time,sequence})
    return u
  }
  assert.equal(r.label,'Army deployed')
  run(20)
  const first=calls.findIndex(a=>a.kind==='truck')
  assert.ok(first>0)
  const [lead,one,two]=calls.slice(first-1)
  assert.deepEqual([lead.kind,one.kind,two.kind],['apc','truck','truck'])
  assert.ok(two.at-lead.at<4)
  assert.ok(lead.sequence>0&&lead.sequence===one.sequence&&one.sequence===two.sequence)
  assert.equal(r.units.filter(u=>u.kind==='truck').length,2)
})

test('ARMY-02 with both carriers on the scene the convoy brings one of its own',t=>{
  const {r,run,player}=armyScene(t)
  for(let i=0;i<2;i++)r.deploy('apc',player.eye)
  r.dispatch=0
  run(24)
  const live=r.units.filter(u=>u.kind==='apc')
  assert.equal(live.length,3)
  assert.equal(live.filter(u=>u.escort).length,1)
  assert.equal(r.units.filter(u=>u.kind==='truck').length,2)
})

test('ARMY-03 eight soldiers jump off the tailgate one after another and nobody lands in the truck',t=>{
  const s=armyScene(t),{c,run}=s,u=s.truck(1.9,-60),jumps=[]
  let most=0
  run(9,time=>{
    const n=s.army.men.length
    if(n>most){jumps.push(time);most=n}
    for(const a of s.army.men)if(!a.airborne)
      assert.ok(Math.abs(a.p.x-u.p.x)>u.s.x*.5||Math.abs(a.p.z-u.p.z)>u.s.z*.5,'nobody stands inside the bed')
  })
  assert.equal(jumps.length,8)
  assert.ok(jumps.every((at,i)=>!i||at-jumps[i-1]>.3))
  assert.ok(u.gate.swing>2&&!u.seated.length)
  assert.ok(c.deployed.has(u)&&!c.disembarking.has(u))
  assert.ok(s.army.men.every(a=>a.role==='truck'&&a.unit===u&&a.p.y<.5))
  // Two teams of four.
  assert.deepEqual([0,1].map(team=>s.army.men.filter(a=>a.soldier.team===team).length),[4,4])
})

test('ARMY-04 a truck that is held up on the way lets its squad off there',t=>{
  const s=armyScene(t),{run}=s,u=s.truck(1.9,-70)
  u.stopped=false
  u.route=null
  run(3)
  assert.equal(s.army.men.length,0)
  run(12)
  assert.equal(s.army.men.length,8)
})

test('ARMY-05 there are never more than 24 soldiers, and nobody gets off without room for them',t=>{
  const s=armyScene(t),{run}=s
  for(let i=0;i<4;i++)s.truck(1.9+i*6,-60)
  let most=0
  run(14,()=>{most=Math.max(most,s.army.men.length)})
  assert.equal(most,24)
  assert.equal(s.army.squads.reduce((n,a)=>n+a.aboard,0),8)
})

test('ARMY-06 a truck that is destroyed on the way takes the squad with it, and every loss counts once',t=>{
  const s=armyScene(t),{arena,r,c,run}=s,u=s.truck(1.9,-60)
  run(.1)
  const cloth=u.canvas.flat().length
  r.damage(u,u.p.clone(),1e3)
  run(1)
  assert.equal(arena.score.fatalities.trooper,8)
  const bodies=c.people.filter(a=>a.role==='truck')
  assert.ok(bodies.length===3&&bodies.every(a=>a.dead))
  assert.ok(!u.seated.length&&!s.army.men.length)
  run(9)
  assert.equal(arena.score.fatalities.trooper,8)
  assert.ok(u.canvas.flat().length<cloth/2,'the canvas burns')
})

test('ARMY-07 those who got off in time fight on without their truck',t=>{
  const s=armyScene(t),{arena,r,run}=s,u=s.truck(1.9,-60)
  run(3.2)
  const out=s.army.men.length
  assert.ok(out>0&&out<8)
  r.damage(u,u.p.clone(),1e3)
  run(4)
  const men=s.army.men.filter(a=>!a.dead)
  assert.ok(men.length>0&&men.length<=out)
  assert.equal(arena.score.fatalities.trooper+men.length,8)
  // The squad still holds a place, or a new truck would come at once.
  assert.equal(s.army.orphans,men.length>2?1:0)
})

test('ARMY-08 a squad that is down to two men sends its truck home and the next one can come',t=>{
  const s=armyScene(t),{arena,r,c,run}=s,u=s.truck(1.9,-60)
  run(7)
  assert.equal(s.army.men.length,8)
  for(const a of s.army.men.slice(0,6))c.kill(a,vec(0,1,1),6)
  run(1.5)
  assert.equal(arena.score.fatalities.trooper,6)
  assert.ok(!r.units.includes(u))
  assert.ok(r.reserve.truck>arena.time)
})

test('ARMY-09 below five stars the soldiers withdraw and put nobody in their place',t=>{
  const s=armyScene(t),{r,c,run}=s
  s.truck(1.9,-60)
  run(8)
  const men=s.army.men.slice()
  assert.equal(men.length,8)
  r.level=4
  run(5)
  assert.equal(s.army.men.length,0)
  assert.ok(men.every(a=>!a.soldier&&!a.crouch&&!a.prone&&!a.lean))
  assert.ok(!c.army.squads.length)
})

test('ARMY-10 a squad stays in its truck on the deck of a landing craft and on a bridge',t=>{
  const s=armyScene(t),{r,run}=s,u=s.truck(1.9,-70)
  u.aboard={}
  run(8)
  assert.equal(s.army.men.length,0)
  // Ashore it stands still for a moment before it drives on. That is no jam.
  u.aboard=null
  u.stopped=false
  u.route=null
  run(3)
  assert.equal(s.army.men.length,0)
  run(3)
  assert.ok(s.army.men.length>0)
  const b=s.truck(400,-56)
  r.lastKnown.set(380,1.67,-56)
  run(6)
  assert.equal(b.squad.aboard,8)
})

test('ARMY-11 in stop-and-go traffic the squad gets off and walks, on a free road it stays seated',t=>{
  const s=armyScene(t),{run}=s,u=s.truck(1.9,-88)
  u.stopped=false
  u.route=null
  // Every three seconds the queue moves on by one length.
  const creep=time=>{
    u.speed=s.arena.time<u.holdUntil?0:time%3<1?3:0
    u.p.z+=u.speed*dt
  }
  run(15,creep)
  assert.equal(s.army.men.length,8)
  const b=s.truck(-54,-110)
  b.stopped=false
  b.route=null
  b.speed=6
  run(12,()=>{b.p.z+=b.speed*dt})
  assert.equal(b.squad.aboard,8)
})

test('ARMY-12 the convoy sets off before a tank that is called at the same time',t=>{
  const {r,run}=armyScene(t),calls=[],deploy=r.deploy.bind(r)
  r.dispatch=0
  r.deploy=(kind,...rest)=>{
    const u=deploy(kind,...rest)
    if(u)calls.push(kind)
    return u
  }
  run(20)
  assert.ok(calls.includes('tank'))
  assert.ok(calls.lastIndexOf('truck')<calls.indexOf('tank'),calls.join(' '))
})
