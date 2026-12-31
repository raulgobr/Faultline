import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Score} from '../src/game/score.js'
import {Response} from '../src/game/response.js'
import {Player} from '../src/game/player.js'
import {Targets} from '../src/game/targets.js'
import {Effects} from '../src/game/effects.js'
import {vec,FORWARD} from '../src/game/common.js'

function incident(){
  const score=new Score()
  const player=new Player()
  const stars=[]
  const arena={score,time:0,emit(k,p,s){if(k==='alert')stars.push([s,arena.time])}}
  const r=new Response(arena,player)
  const advance=seconds=>{arena.time=seconds;r.updateLevel()}
  return {score,arena,r,player,advance,stars}
}
function damage(score,n,floors=10){
  for(let i=0;i<n;i++)score.destroy({kind:'tower'},floors)
}

test('several destroyed buildings escalate faster than the same number of floors in a single tower',()=>{
  const single=incident(), many=incident()
  const tower={kind:'tower'}
  for(let n=0;n<3;n++)single.score.destroy(tower,7)
  damage(many.score,3,7)
  assert.equal(single.score.counts.floors,many.score.counts.floors)
  assert.equal(single.r.targetLevel,1)
  assert.equal(many.r.targetLevel,3)
  for(const s of [single,many]){
    s.advance(14.98)
    assert.equal(s.r.level,0)
    s.advance(15)
    assert.equal(s.r.level,1)
  }
  assert.ok(many.r.advance<single.r.advance)
  many.advance(many.r.advance)
  assert.equal(many.r.level,2)
  many.advance(many.r.advance)
  assert.equal(many.r.level,3)
  assert.equal(many.r.pending,0)
  assert.equal(single.r.pending,0)
  many.advance(many.arena.time+18)
  assert.equal(many.r.level,2)
})

test('a major incident earns all six tiers one after another without requiring extra shots',()=>{
  const s=incident()
  damage(s.score,4,12)
  assert.ok(s.r.points>600&&s.r.points<700)
  while(s.r.targetLevel<6)s.score.destroy({kind:'bridge'})
  const {points}=s.r
  assert.equal(s.r.pending,6)
  assert.equal(s.r.level,0)
  let previous=0
  for(const [i,delay] of [15,30,42,45,51,60].entries()){
    const at=s.r.advance
    assert.ok(at-previous>=4-1e-8 && at-previous<=delay)
    s.advance(at-.01)
    assert.equal(s.r.level,i)
    s.advance(at)
    assert.equal(s.r.level,i+1)
    assert.equal(s.r.pending,5-i)
    previous=at
  }
  assert.equal(s.r.points,points)
  assert.deepEqual(s.stars.map(([n])=>n),[1,2,3,4,5,6])
})

test('the more of the city is gone, the sooner the next star comes',()=>{
  const times=[1,2,3,4,6,8,11].map(n=>{
    const s=incident()
    damage(s.score,n,12)
    const at=[]
    while(s.r.pending){
      s.advance(s.r.advance)
      at.push(s.arena.time)
    }
    return at
  })
  // One or two buildings are ordinary trouble.
  assert.equal(times[0][0],15)
  assert.equal(times[1][0],15)
  assert.ok(times[1][1]>30)
  for(let i=1;i<times.length;i++)for(const [star,at] of times[i-1].entries()){
    assert.ok(times[i][star]<=at+1e-9,'star '+(star+1)+' after '+times[i][star]+' s instead of '+at)
  }
  // From six on, everything comes within half a minute, still star by star.
  assert.equal(times.at(-1).length,6)
  for(const at of times.slice(4)){
    assert.ok(at.at(-1)<30,'last star after '+at.at(-1))
    assert.ok(at.every((time,i)=>!i||time-at[i-1]>=4-1e-9))
  }
})

test('destruction during the wait brings the next star forward',()=>{
  const s=incident()
  damage(s.score,1,12)
  s.advance(6)
  assert.equal(s.r.level,0)
  damage(s.score,9,12)
  assert.ok(s.r.advance<=6)
  s.advance(6.02)
  assert.equal(s.r.level,1)
})

test('one distinct vehicle counts once and weighted severity ignores the arcade multiplier',()=>{
  const low=incident(),high=incident()
  low.r.event('hit',low.player.eye,750)
  high.score.multiplier=8
  high.r.event('hit',high.player.eye,6000)
  assert.equal(low.r.points,high.r.points)
  const car={kind:'patrol'}
  low.score.destroy(car)
  high.score.destroy({kind:'tank'})
  const total=low.r.points
  low.score.destroy(car)
  assert.equal(low.r.points,total)
  assert.ok(high.r.points>low.r.points)
})

test('vanishing preserves the current star and earned reports without adding unseen losses',()=>{
  const s=incident()
  damage(s.score,4)
  s.advance(15)
  const report=s.r.points
  assert.equal(s.r.level,1)
  assert.equal(s.r.pending,2)
  s.player.vanished=true
  s.advance(16)
  damage(s.score,6)
  s.advance(180)
  assert.equal(s.r.points,report)
  assert.equal(s.r.level,1)
  assert.equal(s.r.pending,0)
  s.player.vanished=false
  s.advance(181)
  assert.ok(s.r.searching)
  s.r.event('shoot',s.player.eye,1)
  assert.equal(s.r.pending,2)
  assert.ok(s.r.advance>181)
})

test('X takes the most dangerous exposed unit, even behind the current view, and keeps it until it is gone',()=>{
  const unit=(kind,hp,x,z)=>({kind,hp,p:vec(x,0,z),v:vec()})
  const tank=unit('tank',240,-26,72)
  const other=unit('tank',200,3,-32)
  const heli=unit('helicopter',125,1,-17)
  const carrier=unit('apc',160,0,-12)
  const patrol=unit('patrol',75,0,-4)
  const engine=unit('engine',500,0,-2)
  const walls=new Set()
  const arena={time:0,response:{level:6,units:[patrol,other,carrier,engine,tank,heli]},physics:{
    ray(eye,dir){return walls.has(Math.sign(dir.x))?{obj:{kind:'tower'}}:null}
  }}
  const player={eye:vec(),dir:FORWARD,weapon:1}
  const targets=new Targets({getContext:()=>({})})
  function lock(){
    targets.focus(arena,player)
    return targets.lock
  }
  // The carrier does the most harm, and keeps the lock when it is nearly finished.
  assert.ok(lock()===carrier)
  carrier.hp=12
  assert.ok(lock()===carrier)
  carrier.wrecked=true
  // Then the tanks, the closer one first.
  assert.ok(lock()===other)
  other.hp=12
  tank.hp=11
  assert.ok(lock()===other)
  // Out of sight for good. The next one waits behind the player.
  walls.add(1)
  arena.time=2
  assert.ok(lock()===tank)
  walls.clear()
  assert.ok(lock()===tank)
  tank.hp=other.hp=0
  assert.ok(lock()===heli)
  heli.hp=0
  assert.ok(lock()===patrol)
  const newTarget=unit('helicopter',111,-10,-20)
  arena.response.units.push(newTarget)
  assert.ok(lock()===patrol)
  // Only a fresh start makes a new choice while the old target is still there.
  targets.releaseRun()
  assert.ok(lock()===newTarget)
  newTarget.failing=true
  assert.ok(lock()===patrol)
  patrol.hp=0
  newTarget.hp=0
  assert.ok(lock()===null)
})

test('one tap turns fully even for a target behind the player, and holding follows motion smoothly',()=>{
  const player=new Player()
  player.eye.set(2,5,-11)
  const direction=vec(-1,.55,2).normalize()
  player.focus(player.eye.clone().addScaledVector(direction,26))
  assert.ok(player.dir.dot(direction)>.999999)
  const next=vec(1,-.4,1).normalize()
  const point=player.eye.clone().addScaledVector(next,26)
  player.focus(point,1/60)
  assert.ok(player.dir.dot(next)>direction.dot(next)&&player.dir.dot(next)<.99)
  for(let i=0;i<35;i++)player.focus(point,1/60)
  assert.ok(player.dir.dot(next)>.999999)
})

test('no effect, legacy preference, or running animation can shake the view away from the crosshair',()=>{
  const player=new Player()
  const fx=new Effects()
  player.grounded=true
  player.flying=false
  const p=player.eye.clone()
  for(const kind of ['blast','auto','armor','collapse','impact','vanish','arrival']){
    fx.emit(kind,p,6,p,FORWARD)
    const view=player.view({fov:67,quality:'high',shake:true},fx)
    assert.deepEqual(view.q,player.q)
    assert.deepEqual(view.eye,player.eye)
    assert.equal(view.fov,67)
    assert.deepEqual(FORWARD.clone().applyQuaternion(view.q),player.dir)
  }
})
