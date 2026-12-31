import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {AudioFX} from '../src/game/audio.js'
import {Tape} from '../src/game/audio-music.js'
import {BAR,BEAT,RATE} from '../src/game/audio-music-theme.js'
import {defaults,restore} from '../src/game/settings.js'
import {FakeAudioContext,installAudio} from './helpers/fake-audio.js'
import {dt,stage} from './helpers/sound-stage.js'

// The mixer on a stand-in device with a band that plays nothing but silence.
// It answers `slack` frames after an order, and says what it was told.
function concert(t,{slack=6,settings={},band}={}){
  const {ctx,restore:back}=installAudio(new FakeAudioContext()),orders=[],mail=[],workers=[],returned=[]
  const hire=()=>{
    const worker={ended:false,terminate(){this.ended=true},postMessage(m){
      if(m.sheets)returned.push(m.sheets)
      if(m.ticket===undefined)return
      orders.push(m)
      const data=[0,1].map(()=>new Float32Array(2*BAR*RATE))
      mail.push({left:slack,worker,data:{ticket:m.ticket,cue:!!m.cue,seconds:m.cue?2*BAR:BAR,length:1.5*BAR*RATE,data}})
    }}
    workers.push(worker)
    return worker
  }
  const audio=new AudioFX(null,band??hire),eye=vec(0,1.7,0),view=vec(0,0,-1),starts=[]
  t.after(()=>{audio.pause();back()})
  audio.configure({volume:1,music:.5,muted:false,...settings})
  audio.unlock()
  const lay=audio.music.lay.bind(audio.music)
  audio.music.lay=(take,at)=>{lay(take,at);starts.push(take)}
  const player={eye,velocity:vec(),craft:null,mask:false,grounded:true,flying:false,vanished:false,slow:false}
  const response={units:[],shots:[],player,hp:100,level:0,pending:0,advance:0,searching:false}
  const arena={time:0,look:'day',city:{towers:[]},cars:[],falling:[],rubble:new Set(),response}
  const run=seconds=>{
    for(let i=0;i<Math.round(seconds/dt);i++){
      ctx.advance(dt)
      arena.time+=dt*(player.slow?.25:1)
      for(const m of mail.splice(0)){
        if(--m.left>0)mail.push(m)
        else if(!m.worker.ended)m.worker.onmessage({data:m.data})
      }
      audio.update(eye,view,0,player.slow,false,false,arena,{fires:[],chips:[],contacts:[]})
    }
  }
  const moods=()=>orders.filter(o=>o.mood).map(o=>o.mood),cues=()=>orders.filter(o=>o.cue).map(o=>o.cue)
  return {ctx,audio,music:audio.music,arena,player,response,eye,run,orders,moods,cues,workers,returned,starts,bars:()=>starts.filter(a=>!a.cue)}
}
const near=(a,b,by=1e-6)=>assert.ok(Math.abs(a-b)<by,a+' is not '+b)

test('the tape knows where it is while its speed changes',()=>{
  const tape=new Tape()
  tape.bend(2/3,4,.4)
  near(tape.place(4),4);near(tape.speed(4.2),5/6);near(tape.place(4.4),4+.4*5/6);near(tape.place(5.4),4+.4*5/6+2/3)
  tape.bend(1,5.5,.4)
  for(const t of [5.5,5.6,5.9,6,9])near(tape.when(tape.place(t)),t)
})
test('one bar follows the other on the beat, ordered a second before it begins',t=>{
  const s=concert(t)
  s.run(BAR*6+1)
  const bars=s.bars()
  assert.ok(bars.length>=6&&s.workers.length===1)
  for(let i=1;i<bars.length;i++)near(bars[i].at-bars[i-1].at,BAR)
  // Two bars overlap, and what has rung out is let go. The band gets its sheets
  // back, so nobody has to clear up after it.
  assert.ok(s.music.takes.size<=3&&s.returned.length===bars.length&&bars[0].buffer.length===1.5*BAR*RATE)
  assert.ok([...s.music.takes].every(a=>a.node.buffer===a.buffer))
})
test('a late bar holds the music up but never doubles or drops a beat',t=>{
  const s=concert(t,{slack:90})
  s.run(BAR*5)
  const bars=s.bars()
  for(let i=1;i<bars.length;i++)assert.ok(bars[i].at-bars[i-1].at>=BAR-1e-6)
  assert.ok(bars.length>=3)
})
test('slow motion lowers and stretches the music without a gap',t=>{
  const s=concert(t)
  s.run(BAR*2+1.6)
  // The next bar is laid already. It has to move.
  assert.ok([...s.music.takes].some(a=>a.at>s.ctx.currentTime))
  s.player.slow=true
  s.run(1)
  for(const {node} of s.music.takes)near(node.playbackRate.value,2/3,1e-3)
  s.run(BAR*3)
  const slow=s.bars().filter(a=>!a.node||a.at).slice(-3)
  near(slow[1].at-slow[0].at,BAR*1.5,1e-6)
  s.player.slow=false
  s.run(BAR*3)
  const {tape}=s.music,last=s.bars().slice(-2)
  near(last[1].at-last[0].at,BAR)
  for(const a of s.music.takes)near(a.node.playbackRate.value,1,1e-3)
  assert.ok(tape.to===1)
})
test('music at zero, or the mute button, costs nothing at all',t=>{
  const off=concert(t,{settings:{music:0}}),before=off.ctx.nodes.length
  off.run(3)
  assert.ok(!off.workers.length&&!off.orders.length&&off.ctx.nodes.length>=before&&!off.music.bed)
  const s=concert(t)
  s.run(3)
  assert.ok(s.music.takes.size>0)
  s.audio.configure({volume:1,music:.5,muted:true})
  assert.ok(s.workers[0].ended&&!s.music.takes.size)
  s.run(2)
  assert.equal(s.workers.length,1)
  s.audio.configure({volume:1,music:.5,muted:false})
  s.run(2)
  assert.ok(s.workers.length===2&&s.music.takes.size>0)
  s.audio.configure({volume:1,music:0,muted:false})
  s.run(2)
  assert.ok(s.workers[1].ended&&!s.music.takes.size&&s.workers.length===2)
})
test('a pause silences the music at once, and it goes on afterwards',t=>{
  const s=concert(t)
  s.run(BAR*1.5)
  const {takes}=s.music
  s.audio.pause()
  assert.ok([...takes].every(a=>a.node.until<=s.ctx.currentTime+.25))
  const asked=s.orders.length
  s.ctx.advance(5)
  assert.ok(s.orders.length===asked&&s.ctx.playing.size===0&&s.music.master.gain.value<1e-4)
  s.run(1)
  assert.ok(s.orders.length>asked&&s.music.takes.size>0&&s.workers.length===1&&s.music.master.gain.value>.3)
})
test('the music has a volume of its own',t=>{
  const s=concert(t),level=()=>s.music.master.gain.value
  s.run(3)
  const half=level(),whole=s.audio.mix.master.gain.value
  s.audio.configure({volume:1,music:1})
  s.run(3)
  near(level()/half,2,.03)
  near(s.audio.mix.master.gain.value,whole)
  s.audio.configure({volume:.3,music:1})
  s.run(1)
  near(level()/half,2,.02)
  assert.ok(defaults.music===.5&&restore({music:.2}).music===.2&&restore({music:7}).music===1&&restore({music:'x'}).music===.5&&restore({music:0}).music===0)
})
test('the band hears of stars, hiding, wounds and the end of a chase',t=>{
  const s=concert(t),{response,player}=s,last=()=>s.moods().at(-1)
  s.run(BAR*2)
  assert.ok(last().level===0&&!last().hunted&&!last().over)
  response.level=4;response.hp=20
  s.run(BAR*2)
  assert.ok(last().level===4&&last().weak>.6)
  player.vanished=true
  s.run(BAR*2)
  assert.ok(last().hunted)
  player.vanished=false;response.searching=true;response.hp=100
  s.run(BAR*2)
  assert.ok(last().hunted&&last().weak===0)
  response.searching=false;response.level=0
  s.run(BAR*4)
  assert.equal(s.moods().filter(m=>m.over).length,1)
})
test('the giant has its theme for as long as it is alive, and one fanfare when it falls',t=>{
  const s=concert(t),{arena,response}=s,last=()=>s.moods().at(-1)
  response.level=3
  arena.boss={alive:true,state:'hunt',hp:900,maxHp:900,p:vec(0,0,-300)}
  s.run(BAR*2)
  assert.equal(last().level,7)
  // It may withdraw and keep its armor. Then nobody is there any more.
  Object.assign(arena.boss,{alive:false,state:'away'})
  s.run(BAR*2)
  assert.equal(last().level,3)
  // First it gives way. Its magazines go up later, and are no second victory.
  for(const size of [1,2,3]){
    s.audio.play('bossFall',vec(0,20,-300),size)
    s.run(1)
  }
  assert.deepEqual(s.cues(),['won'])
})
test('the music reaches a new star together with it',t=>{
  const s=concert(t),{response,arena}=s
  response.level=2
  s.run(BAR*2)
  Object.assign(response,{pending:1,advance:arena.time+30})
  s.run(BAR*2)
  assert.equal(s.moods().at(-1).level,2)
  response.advance=arena.time
  s.run(BAR)
  assert.equal(s.moods().at(-1).level,3)
})
test('a tower that falls in view gets a chord, one behind the back only stirs the band',t=>{
  const s=concert(t),fall=(x,z,mass=1800)=>s.audio.play('collapse',vec(x,30,z),14,{materialMass:mass})
  s.run(BAR*2)
  fall(0,150)
  fall(0,-900)
  fall(20,-120,90)
  assert.deepEqual(s.cues(),[])
  s.run(BAR)
  assert.ok(s.moods().at(-1).heat>.5)
  fall(20,-150)
  fall(30,-150)
  assert.deepEqual(s.cues(),['fall'])
  s.run(.5)
  const cue=s.starts.find(a=>a.cue)
  near(cue.spot/BEAT,Math.round(cue.spot/BEAT))
  assert.ok(s.music.bed.gain.at(cue.at+1)<.35&&s.music.bed.gain.at(cue.at+12)>.95)
  s.run(40)
  assert.ok(s.moods().at(-1).heat<.05)
  fall(20,-150)
  s.audio.play('missionWon',vec(),1)
  s.audio.play('missionLost',vec(),1)
  assert.deepEqual(s.cues(),['fall','fall','won','lost'])
})
test('a player who loses his armor hears a blow and no happy end',t=>{
  const s=concert(t)
  s.response.level=3
  s.run(BAR*2)
  s.audio.play('disabled',vec(),1)
  s.response.level=0
  s.run(BAR*3)
  assert.deepEqual(s.cues(),['down'])
  assert.ok(s.moods().every(m=>!m.over)&&s.moods().at(-1).level===0)
  // An earthquake keeps the band going for as long as it lasts.
  s.arena.disasters={active:{kind:'quake',left:30}}
  s.run(BAR*8)
  assert.ok(s.moods().at(-1).heat>.5)
})
test('explosions, warnings and a roof overhead push the music back',t=>{
  const s=concert(t),way=()=>s.music.way.gain.value
  s.run(3)
  near(way(),1)
  s.music.duck(s.ctx.currentTime,1.6)
  s.run(.2)
  assert.ok(way()<.3)
  s.run(6)
  assert.ok(way()>.97)
  s.audio.play('missileWarning',null,.5)
  s.run(.2)
  assert.ok(way()<.5)
  s.run(6)
  const open=s.music.master.gain.value
  assert.ok(s.music.tone.frequency.value>15000)
  s.music.colour({home:{},falling:0},s.player,s.ctx.currentTime)
  s.ctx.advance(1.5)
  assert.ok(s.music.tone.frequency.value<1000&&s.music.master.gain.value<open)
})
test('a blast in the mixer makes room by itself',t=>{
  const s=stage(t),heard=[]
  s.audio.music.duck=(at,level)=>heard.push(level)
  s.audio.play('blast',vec(0,2,-20),9.65)
  s.run(.2)
  assert.ok(heard.some(level=>level>.5))
})
test('without a second thread the game goes on without music',t=>{
  const s=concert(t,{band:()=>{throw Error('forbidden')}})
  s.run(2)
  assert.ok(!s.audio.disabled&&!s.music.worker&&!s.music.on)
  // One that breaks down is replaced twice, and then never again.
  const broken=concert(t)
  for(let n=1;n<=3;n++){
    broken.run(1)
    assert.ok(broken.workers.length===n&&broken.music.on)
    broken.workers.at(-1).onerror()
  }
  broken.run(3)
  assert.ok(broken.workers.length===3&&broken.workers.every(w=>w.ended)&&!broken.music.on&&!broken.audio.disabled)
})
