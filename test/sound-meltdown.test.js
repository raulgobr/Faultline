import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {gale} from '../src/game/audio-blast.js'
import {stage} from './helpers/sound-stage.js'
import {unpack} from './helpers/sound-packs.js'

// The end of the nuclear power station, from the first siren to the falling ash.
const CORE=vec(600,8,200)
const plant=(t,far=340)=>{
  const s=stage(t),reactor={state:'running',heat:0,left:0,p:CORE.clone(),front:0}
  unpack(s)
  s.arena.reactor=reactor
  s.eye.set(CORE.x-far,1.7,CORE.z)
  const level=name=>s.loop(name)?.last.level??0
  // The blast as reactor.js reports it: the front runs at 170 m/s.
  const blow=seconds=>{const heard=[];for(let i=0;i<seconds*60;i++){reactor.front+=170/60;heard.push(...s.run(1/60))}return heard}
  return {...s,reactor,level,blow}
}

test('sirens wail over the whole land in the alarm, faster in the end, and stop when it is over',t=>{
  const s=plant(t)
  s.run(3)
  assert.ok(!s.level('land siren'))
  s.reactor.state='alarm'
  s.reactor.heat=.4
  s.run(4)
  const near=s.level('land siren')
  assert.ok(near>.04&&s.texture(s.loop('land siren'))==='wail')
  // Far out in the mountains it is weaker, but there.
  s.eye.set(-900,40,-1900)
  s.run(4)
  assert.ok(s.level('land siren')>.02&&s.level('land siren')<=near*1.05)
  s.reactor.state='critical'
  s.reactor.left=22
  s.run(3)
  assert.equal(s.texture(s.loop('land siren')),'urgent')
  s.reactor.state='running'
  s.run(3)
  assert.ok(!s.audio.loops.live.has('land siren')&&!s.audio.loops.live.has('far siren'))
})
test('a calm voice counts: every fifth number, and all of the last ten',t=>{
  const s=plant(t)
  s.reactor.state='critical'
  const told=[]
  for(let left=25;left>0;left-=1/60){
    s.reactor.left=left
    for(const a of s.run(1/60))if(a.kind==='reactorCount')told.push(a.size)
  }
  assert.deepEqual(told,[25,20,15,10,9,8,7,6,5,4,3,2,1])
})
test('the flash is silent, and the crack comes with the front',t=>{
  const s=plant(t,510),{calm}=s.audio.mix
  s.arena.reactor.state='critical'
  s.run(1)
  s.reactor.state='blast'
  s.audio.play('reactorBlast',CORE.clone(),1)
  const before=s.blow(2.8)
  assert.ok(calm.gain.value<.01)
  assert.ok(!before.some(a=>a.kind==='reactorShock'))
  const heard=s.blow(.6)
  assert.equal(heard.filter(a=>a.kind==='reactorShock').length,1)
  s.blow(.4)
  assert.ok(calm.gain.value>.95)
  assert.ok(s.level('blast wind')>.2)
})
test('wind goes out and comes back, thunder stays for half a minute, then only ash falls',t=>{
  const s=plant(t),{ash}=s.audio.mix
  s.reactor.state='blast'
  s.audio.play('reactorBlast',CORE.clone(),1)
  s.blow(8)
  s.reactor.state='after'
  assert.ok(s.level('blast rumble')>.1)
  s.blow(40)
  assert.ok(!['blast wind','blast rumble','blast ground'].some(name=>s.audio.loops.live.has(name)))
  assert.ok(ash.gain.value<.5)
  s.blow(110)
  assert.ok(ash.gain.value>.7)
  assert.equal(s.audio.voices.live.size,0)
  assert.ok(gale(.3)>.7&&gale(4.2)===0&&gale(7)<-.3&&gale(30)===0&&gale(-1)===0)
})
test('two kilometres away the front arrives in its own time, though the reactor stops counting',t=>{
  const s=plant(t),far=2040
  s.eye.set(CORE.x+far,1.7,CORE.z)
  s.reactor.state='blast'
  s.audio.play('reactorBlast',CORE.clone(),1)
  let when=null,least=1
  for(let i=1;i<60*20&&when===null;i++){
    s.reactor.front=Math.min(720,i/60*170)
    if(s.reactor.front>=720)s.reactor.state='after'
    if(s.run(1/60).some(a=>a.kind==='reactorShock'))when=i/60
    else if(i>60&&i<170)least=Math.min(least,s.audio.mix.calm.gain.value)
  }
  // First it is as quiet as anywhere. Later the player hears a little of himself again.
  assert.ok(least<.02)
  assert.ok(Math.abs(when-far/170)<.4,String(when))
})
test('a pause between the flash and the front stops the front, for the ears as well',t=>{
  const s=plant(t,1020),{ash}=s.audio.mix
  s.reactor.state='blast'
  s.audio.play('reactorBlast',CORE.clone(),1)
  assert.ok(!s.blow(2).some(a=>a.kind==='reactorShock'))
  // The device runs on while the game stands still.
  s.audio.pause()
  s.ctx.advance(30)
  assert.ok(!s.blow(3).some(a=>a.kind==='reactorShock'),'a boom before the wave')
  assert.equal(s.blow(1.6).filter(a=>a.kind==='reactorShock').length,1)
  s.blow(3)
  s.audio.pause()
  s.ctx.advance(60)
  s.blow(4)
  assert.ok(s.level('blast rumble')>.05,'the thunder is not over yet')
  assert.ok(ash.gain.value<.3)
})
test('a new city has all of its sound, whenever the last one was left after the flash',t=>{
  const s=plant(t),{calm,hollow,ash}=s.audio.mix,gains=()=>[calm,hollow,ash].map(a=>a.gain.value)
  // Once in the silence before the front, once under the ash behind it.
  for(const seconds of [1,8]){
    s.reactor.state='blast'
    s.audio.play('reactorBlast',CORE.clone(),1)
    s.blow(seconds)
    assert.ok(Math.min(...gains())<.2,String(gains()))
    s.audio.releaseRun()
    s.reactor.state='running'
    s.reactor.front=0
    s.run(1)
    assert.ok(Math.min(...gains())>.99,String(gains()))
  }
})
test('without a word about the front it still arrives, and a pause does not bring it back',t=>{
  const s=plant(t)
  s.reactor.state='blast'
  delete s.reactor.front
  s.audio.play('reactorBlast',CORE.clone(),1)
  const heard=[]
  for(let i=0;i<60*8;i++)heard.push(...s.run(1/60))
  assert.equal(heard.filter(a=>a.kind==='reactorShock').length,1)
  s.reactor.state='after'
  s.audio.pause()
  assert.ok(!s.run(20).some(a=>a.kind==='reactorShock'))
})
