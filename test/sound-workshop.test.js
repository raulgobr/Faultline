import test from 'node:test'
import assert from 'node:assert/strict'
import {AudioFX} from '../src/game/audio.js'
import {painter} from '../src/game/audio-textures.js'
import '../src/game/audio-workshop.js'
import {FakeAudioContext,installAudio} from './helpers/fake-audio.js'

// The other thread, played by this one. It answers when the test says so.
function workshop(){
  const sent=[],worker={order:null,ended:false,postMessage(order){this.order=order},terminate(){this.ended=true}}
  const deliver=()=>{
    const post=globalThis.postMessage
    globalThis.postMessage=(recording,transfer)=>{
      if(recording)assert.ok(recording.data.every(d=>transfer.includes(d.buffer)))
      sent.push(recording)
    }
    try{globalThis.onmessage({data:worker.order})}finally{globalThis.postMessage=post}
    for(const data of sent.splice(0))worker.onmessage({data})
  }
  return {worker,deliver}
}
function mixer(t,make){
  const {ctx,restore}=installAudio(new FakeAudioContext()),audio=new AudioFX(make)
  t.after(()=>{audio.pause();restore()})
  audio.configure({volume:1})
  audio.unlock()
  return {ctx,audio}
}
const contents=bank=>Object.entries(bank).map(([name,list])=>[name,[list].flat().map(b=>b.length*b.numberOfChannels)]).sort(([a],[b])=>a<b?-1:1)

test('recordings come from another thread, and none is made on this one',t=>{
  const {worker,deliver}=workshop(),{audio,ctx}=mixer(t,()=>worker)
  assert.ok(!audio.painting&&!Object.keys(audio.bank).length&&worker.order.rate===ctx.sampleRate)
  // Until they arrive the game is silent, and nothing fails.
  audio.play('pump')
  assert.equal(audio.voices.sources,0)
  deliver()
  const bank={}
  for(const _ of painter(ctx,bank));
  assert.deepEqual(contents(audio.bank),contents(bank))
  assert.ok(worker.ended&&audio.mix.replies.street&&audio.mix.replies.room)
  audio.play('pump')
  assert.ok(audio.voices.sources>0)
})
test('without that thread the recordings are made here',t=>{
  const {worker}=workshop(),{audio}=mixer(t,()=>worker)
  worker.onerror()
  audio.paint()
  assert.ok(worker.ended&&audio.bank.air&&audio.bank.shotgun.length===3&&audio.mix.replies.street)
  const other=mixer(t,()=>{throw Error('forbidden')})
  other.audio.paint()
  assert.ok(!other.audio.disabled&&other.audio.bank.shotgun.length===3)
})
