import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Crowd} from '../src/game/crowd.js'
import {Response} from '../src/game/response.js'
import {Effects} from '../src/game/effects.js'
import {vec,seeded,rot} from '../src/game/common.js'
import {breakingDeck} from '../src/game/road-course.js'
import {createBridge} from '../src/game/bridge-model.js'
import {roads} from '../src/game/harbor.js'

test('A joint under the bumper releases stationary traffic on each crossing, but gentle sag does not',()=>{
  for(const k of [0,1,3]){
    const b=createBridge(k,roads[k]),panel=b.deck[2]
    const point=d=>vec(b.road,0,-d).applyQuaternion(b.q)
    const car={bridge:b,p:point(panel.start-2.2),velocity:0,s:vec(2,1.8,4.6)}
    b.moving.add(panel)
    assert.ok(!breakingDeck(car,dt))
    panel.failure={start:1,delay:.5}
    assert.ok(breakingDeck(car,dt))
    car.p=point(panel.start-2.5)
    assert.ok(!breakingDeck(car,dt))
    car.velocity=11
    assert.ok(breakingDeck(car,dt))
    car.p=point(panel.start-9)
    assert.ok(!breakingDeck(car,dt))
  }
})

test('A car already riding a sagging deck retains its measured descent and road speed',async t=>{
  await Physics.ready()
  const ph=new Physics()
  t.after(()=>ph.dispose())
  const car={kind:'car',vehicle:true,span:true,bridge:{moving:new Set([{}])},
    p:vec(56,1,-260),q:rot(0,0),s:vec(2,1.8,4.6),velocity:6}
  ph.attach(car,true)
  car.p.add(vec(0,-1.2*dt,-6*dt))
  car.body.setNextKinematicTranslation(car.p)
  ph.step()
  ph.awaken(car)
  const v=car.body.linvel()
  assert.ok(Math.abs(v.y+1.2)<.001&&Math.abs(v.z+6)<.001)
})

test('Three Impulse shots in the populated city cannot launch the Northbank traffic off a breaking joint',async t=>{
  await Physics.ready()
  const original=Math.random
  Math.random=seeded(10987)
  t.after(()=>{Math.random=original})
  const player=new Player(),fx=new Effects()
  const a=new Arena('free',(kind,p,size,dir,obj)=>{
    fx.emit(kind,p,size,player.eye,dir,obj)
    a.crowd?.event(kind,p,size,dir,obj)
    a.response?.event(kind,p,size)
  })
  t.after(()=>a.dispose())
  a.fx=fx
  a.crowd=new Crowd(a)
  a.response=new Response(a,player)
  a.detail=2
  const fleet=a.cars.slice(),car=fleet[805],taxi=fleet[788],initial=car.p.y
  let release=0,peak=-Infinity
  for(let n=-15;n<=245;n++){
    if(n===1){
      player.eye.set(100,21,-344)
      player.dir.copy(vec(64,12,-292).sub(player.eye).normalize())
    }
    a.step(dt,{origin:player.eye,dir:player.dir,weapon:0,fire:n>=1&&n<=74})
    a.crowd.step(dt,player.eye,player)
    fx.step(dt,a)
    a.score.tick(dt)
    if(car.active&&!release)release=n
    if(n<=0)assert.ok(!car.active&&Math.abs(car.p.y-initial)<.001)
    for(const actor of [car,taxi])if(actor.active&&actor.body){
      peak=Math.max(peak,actor.p.y)
      assert.ok(actor.body.linvel().y<4,'unexpected vertical impulse on tick '+n)
    }
  }
  assert.ok(release>0&&release<117)
  assert.ok(peak>.1&&peak<1.6)
  assert.equal(a.score.counts.bridge,1)
})
