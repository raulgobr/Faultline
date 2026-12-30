import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,UP,FORWARD,rot,MAT} from '../src/game/common.js'
import {AudioFX} from '../src/game/audio.js'
import {Effects} from '../src/game/effects.js'
import {Device} from '../src/game/device.js'
import {Player} from '../src/game/player.js'
import {installAudio} from './helpers/fake-audio.js'

const dt=1/60
test('R051 slab contacts favour the strongest nearby landing before the next sound update',t=>{
  const {restore}=installAudio(),m=mixer(),p=vec(2,0,1)
  t.after(restore)
  m.unlock()
  m.paint()
  m.landing(p,5,m.eye)
  assert.ok(!m.contact)
  m.landing(vec(94,2,7),8100,m.eye)
  m.landing(p,510,m.eye)
  m.landing(vec(32,0,-12),780,m.eye)
  assert.ok(m.contact.p===p)
  assert.equal(m.contact.energy,510)
  m.update(m.eye,m.dir,0,false,false,false,{},{})
  assert.deepEqual([...m.voices.live].map(voice=>voice.kind),['slabLand'])
  m.landing(p,510,m.eye)
  m.pause()
  assert.ok(!m.contact)
})
function mixer(){
  const m=new AudioFX()
  m.eye=vec(0,1.67,0)
  m.dir=FORWARD.clone()
  return m
}
test('R051 shallow contacts keep sliding along the pavement with slower glass friction, then fall silent',()=>{
  const m=mixer(),fx=new Effects()
  const chips=[false,true].map(glass=>({v:vec(9,-.9,0),p:vec(0,.15,-3),s:vec(.4,.1,.24),q:rot(),axis:UP.clone(),
    checked:vec(),bounces:0,spin:3,glass,life:5,age:0}))
  fx.chips=chips
  for(const a of chips){
    fx.collide(a,UP)
    assert.ok(a.slide&&!a.sleeping)
    assert.ok(Math.abs(a.v.y)<1e-8)
  }
  const mix=m.scrape(fx,false)
  assert.ok(mix.level>0&&mix.best===chips[0])
  assert.ok(m.scrape(fx,true).best===chips[1])
  for(let i=0;i<60;i++)for(const a of chips)fx.moveChip(a,dt,{wells:[]},-9.81,false)
  assert.ok(chips[0].sleeping&&!chips[1].sleeping)
  assert.equal(m.scrape(fx,false).level,0)
  assert.ok(m.scrape(fx,true).level>0)
  for(let i=0;i<31;i++)fx.moveChip(chips[1],dt,{wells:[]},-9.81,false)
  assert.equal(m.scrape(fx,true).level,0)
})

test('R052 the loaded grip settles once on foot without changing the camera or aim',()=>{
  const p=new Player(),a={cooldowns:[0,0,0,0,0]}
  p.flying=false;p.grounded=true
  const orient=p.q.clone(),direction=p.dir.clone(),eye=p.eye.clone()
  const far=new Device(),near=new Device(),light=new Device()
  const at=eye.clone().add(vec(2,-1.7,-3))
  near.landing(2400,at,p)
  light.landing(150,at,p)
  far.landing(2400,eye.clone().add(vec(0,0,-43)),p)
  for(const w of [near,far,light])w.update(dt,0,16/9,p,a)
  assert.ok(near.flex>light.flex&&light.flex>far.flex&&near.flex<.04)
  for(let i=0;i<38;i++)near.update(dt,i*dt,16/9,p,a)
  assert.ok(near.flex<.0001)
  assert.ok(p.q.equals(orient)&&p.dir.equals(direction)&&p.eye.equals(eye))
  p.flying=true
  near.landing(6000,at,p)
  assert.ok(near.load<.0001)
})

test('R053 street canyon returns are earlier and stronger than an open quay, and follow roof removal',()=>{
  const m=mixer()
  const b=[-1,1].flatMap(k=>[{x:k*16,z:0,w:8,d:34,top:65,rows:[{}]},{x:0,z:k*18,w:24,d:8,top:90,rows:[{}]}])
  const canyon=m.surroundings(b)
  const open=m.surroundings([])
  const quay=m.surroundings(b.slice(0,1))
  assert.ok(canyon.gain>quay.gain&&quay.gain>open.gain)
  assert.ok(canyon.delay<open.delay&&canyon.gain>open.gain*5)
  m.eye.y=100
  assert.equal(m.surroundings(b).gain,open.gain)
  m.eye.y=1.6
  b.forEach(x=>x.rows.length=0)
  assert.equal(m.surroundings(b).gain,open.gain)
})

test('R054 sirens keep a near tie, blend panning and pitch to the stronger engine and release destroyed units',()=>{
  const m=mixer()
  const one={p:vec(-18,1,0),hp:50,kind:'patrol'},two={p:vec(19,1,0),hp:50,kind:'engine'}
  const units=[one,two]
  const before=m.siren(units,0)
  two.p.x=17.5
  assert.ok(m.siren(units,.03).best===one)
  one.p.x=-60
  const next=m.siren(units,.06)
  assert.ok(next.best===two&&next.pan<0&&next.pan>before.pan)
  assert.ok(next.rate>.83&&next.rate<1)
  for(let i=3;i<21;i++)m.siren(units,i*.03)
  const after=m.siren(units,.63)
  assert.ok(after.pan>.89&&Math.abs(after.rate-.83)<.001)
  two.hp=0
  assert.ok(m.siren(units,.66).best===one)
  one.hp=0
  assert.equal(m.siren(units,.69).level,0)
  assert.ok(!m.alarm)
})

test('small masonry chips scar the hit bay, skip glancing dust, and leave no floating marks when support is removed',()=>{
  const fx=new Effects(),tile={alive:true},row={f:0}
  const wall={kind:'tower',rows:[row]}
  const hit={p:vec(0,8,-20),normal:vec(0,0,1),obj:wall,tile,row,part:{mat:MAT.FACADE}}
  const chip={v:vec(18,0,-1),s:vec(.48,.21,.23)}
  fx.chipWall(chip,hit)
  assert.equal(fx.spalls.length,0)
  chip.v.z=-11
  fx.chipWall(chip,hit)
  fx.chipWall(chip,hit)
  assert.equal(fx.spalls.length,1)
  assert.ok(fx.spalls[0].glass&&fx.spalls[0].center.distanceTo(hit.p)<.02)
  wall.rows.length=0
  fx.drawSpalls(vec(0,8,0))
  assert.equal(fx.spalls.length,0)
})
