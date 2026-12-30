import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,FORWARD} from '../src/game/common.js'
import {AudioFX} from '../src/game/audio.js'
import {CAP,SLOW} from '../src/game/audio-voices.js'
import {CEILING,saturate,curve} from '../src/game/audio-mix.js'
import {absorption,spread,carry,detour,muffle,place} from '../src/game/audio-space.js'
import {recipes} from '../src/game/audio-recipes.js'
import {FakeAudioContext,installAudio} from './helpers/fake-audio.js'

const dt=1/60,ear=vec(0,1.7,0),view=FORWARD.clone()
const block=(x,z,extra={})=>({x,z,w:24,d:24,top:60,rows:[{}],...extra})
const city=(...towers)=>({city:{towers},cars:[],falling:[],rubble:new Set(),response:{units:[],shots:[]}})

// A mixer that runs on the stand-in device, at full volume.
function stage(t,options){
  const {ctx,restore}=installAudio(new FakeAudioContext(options)),audio=new AudioFX()
  t.after(()=>{audio.pause();restore()})
  audio.configure({volume:1})
  audio.unlock()
  audio.paint()
  const arena=city()
  const frame=(slow=false,seconds=dt)=>{
    ctx.advance(seconds)
    audio.update(ear,view,0,slow,false,false,arena,{fires:[],chips:[],contacts:[]})
  }
  frame()
  return {ctx,audio,arena,frame,events:()=>[...audio.voices.live]}
}
const starts=voice=>[...voice.parts].map(p=>p.node.began)

test('without an audio device every public method stays silent and never throws',()=>{
  const before=globalThis.AudioContext
  globalThis.AudioContext=undefined
  try{
    const audio=new AudioFX(),p=vec(4,1,-9)
    audio.configure({volume:.8,muted:false})
    audio.unlock()
    for(const kind of [...Object.keys(recipes),'dust','casualty','nonsense'])audio.play(kind,p,8)
    audio.landing(p,900,ear)
    audio.update(ear,view,12,true,true,true,city(),{})
    audio.pause()
    audio.configure({muted:true})
    assert.ok(!audio.ctx)
  }finally{globalThis.AudioContext=before}
})

test('a device that refuses to open or to make buffers turns the sound off and nothing else',()=>{
  const before=globalThis.AudioContext
  const broken=[function(){throw Error('No device')},function(){
    const ctx=new FakeAudioContext()
    ctx.createBuffer=()=>{throw Error('Out of memory')}
    return ctx
  }]
  try{
    for(const Context of broken){
      globalThis.AudioContext=Context
      const audio=new AudioFX()
      audio.unlock()
      audio.play('blast',vec(0,1,-20),9)
      audio.update(ear,view,0,false,false,false,city(),{})
      audio.pause()
      assert.ok(audio.disabled&&!audio.ready)
    }
  }finally{globalThis.AudioContext=before}
})

test('a blast arrives at the speed of sound, however far away it is',t=>{
  const {audio,ctx,frame,events}=stage(t)
  for(const metres of [34.3,343,1029]){
    audio.play('blast',vec(0,1.7,-metres),9.65)
    frame()
    const first=Math.min(...starts(events().at(-1)))
    assert.ok(Math.abs(first-ctx.currentTime-metres/343)<.01,metres+' m')
    frame(false,8)
  }
})

test('highs fade before lows with distance, so a far blast becomes a rumble',t=>{
  assert.ok(spread(500)/spread(20)<.5*carry(500)/carry(20))
  for(let d=10,last=Infinity;d<900;d*=1.5){
    assert.ok(absorption(d)<=last)
    last=absorption(d)
  }
  assert.ok(absorption(30)>8000&&absorption(700)<1200)
  const {audio,frame,events}=stage(t),names=()=>{
    const {bank}=audio
    return [...events().at(-1).parts].map(p=>Object.keys(bank).find(k=>[bank[k]].flat().includes(p.node.buffer)))
  }
  audio.play('blast',vec(0,1.7,-20),9.65)
  frame()
  assert.ok(names().includes('crack')&&names().includes('debris'))
  frame(false,8)
  audio.play('blast',vec(0,1.7,-600),9.65)
  frame()
  assert.deepEqual(names().sort(),['fireball','roll','thump'])
})

test('sound bends around a building, a little at its corner and a lot in its shadow',()=>{
  const b=block(0,0),from=vec(0,2,40),towers=[b]
  const open=detour(towers,from,vec(60,2,-10)),corner=detour(towers,from,vec(18,2,-10)),shadow=detour(towers,from,vec(0,2,-40))
  assert.equal(open,0)
  assert.ok(corner>0&&corner<.3&&shadow>4)
  assert.ok(muffle(shadow).cut<muffle(corner).cut&&muffle(shadow).gain<muffle(corner).gain)
  assert.equal(detour(towers,vec(0,320,30),vec(0,2,-60)),0)
  assert.equal(detour([{...b,rows:[]}],from,vec(0,2,-40)),0)
  assert.equal(detour([block(0,0,{top:1.5})],from,vec(0,2,-40)),0)
})
test('a structure is not muffled by its own walls when it breaks',()=>{
  const towers=[block(0,0)],heart=vec(0,30,0),listener={eye:vec(0,2,50),dir:view}
  assert.ok(detour(towers,listener.eye,heart)>0)
  assert.equal(detour(towers,listener.eye,heart,true),0)
  const inside=place(listener,heart,towers),exposed=place(listener,heart,towers,{exposed:true})
  assert.ok(exposed.high>inside.high&&exposed.cut>inside.cut)
})
test('a wall between the ear and a blast takes its highs and leaves most of its lows',t=>{
  const heard=towers=>{
    const {audio,arena,frame,events}=stage(t)
    arena.city.towers=towers
    // The mixer looks at the standing buildings four times a second.
    frame(false,.3)
    audio.play('blast',vec(0,2,-50),9.65)
    frame()
    const voice=events().at(-1)
    return {cut:voice.lane.front.frequency.value,high:voice.high,low:voice.low}
  }
  const open=heard([]),covered=heard([block(0,-26)])
  assert.ok(covered.cut<open.cut*.25)
  assert.ok(covered.high<open.high*.5&&covered.low>open.low*.6)
})

test('a crash of many tonnes is heard even when a pebble lands just before it',t=>{
  const {audio,frame,events}=stage(t)
  audio.play('impact',vec(0,1,-20),1.1)
  frame()
  audio.play('impact',vec(0,1,-24),24,{kind:'falling',materialMass:1900,contactSpeed:9})
  frame()
  assert.ok(events().some(v=>v.kind==='impact'&&v.level>1))
})
test('a heavy piece that reports its landing twice is heard once',t=>{
  const {audio,frame,events}=stage(t),p=vec(0,1,-40)
  audio.play('impact',p,12,{kind:'falling',materialMass:900,velocity:vec(0,-14,0)})
  audio.play('chunkHit',p,12,{mass:900,speed:14})
  frame()
  assert.equal(events().filter(v=>v.kind==='impact').length,1)
  // Whichever of the two is heard, the exact energy grinds on underneath.
  assert.ok(audio.collapse.impulse+audio.collapse.contact>15000)
})
test('mass and speed decide how a heavy piece lands',t=>{
  const heard=(mass,speed)=>{
    const {audio,frame,events}=stage(t)
    audio.play('chunkHit',vec(0,1,-40),8,{mass,speed})
    frame()
    const [voice]=events()
    return {level:voice.level,rate:Math.min(...[...voice.parts].map(p=>p.base))}
  }
  const light=heard(20,4),heavy=heard(1500,18)
  assert.ok(heavy.level>light.level*1.8&&heavy.rate<light.rate)
})
test('each crushed storey sounds on its own and keeps the grinding alive between them',t=>{
  const {audio,frame,events}=stage(t),storeys=new Set()
  for(let i=0;i<5;i++){
    audio.play('crushFront',vec(0,44-i*4,-60),14,{width:28,depth:28,storeys:1,volume:120,speed:9+i*3})
    for(let k=0;k<12;k++)frame()
    for(const voice of events())if(voice.kind==='crushFront')storeys.add(voice)
    assert.ok(audio.collapse.contact>0)
  }
  assert.equal(storeys.size,5)
  assert.ok(audio.voices.sources<=CAP[2])
})
test('every kind of event is safe without a size, a direction or details',t=>{
  const {audio,ctx,frame}=stage(t)
  for(const kind of [...Object.keys(recipes),'dust','excavate','nonsense']){
    audio.play(kind,vec(2,1,-12))
    audio.play(kind,vec(2,1,-12),NaN,{})
    frame()
    frame(false,3)
  }
  audio.play('blast',vec(NaN,0,0),9)
  audio.play('dust',vec(0,NaN,0),9)
  audio.landing(vec(NaN,NaN,0),4000,ear)
  audio.play('chunkHit',vec(0,1,-12),9,{mass:300,speed:12})
  frame()
  assert.ok(audio.voices.live.size===1&&!audio.disabled)
  assert.ok(ctx.playing.size>0)
})
test('of thirty simultaneous impacts the loudest is heard and the others grind underneath',t=>{
  const {audio,frame,events}=stage(t)
  for(let i=0;i<30;i++)audio.play('impact',vec(i*.1,1,-14-i),2+(i*7)%30*.75)
  frame()
  const [first,...rest]=events().sort((a,b)=>b.level-a.level)
  assert.ok(first.level>recipes.impact.loud(20)*spread(40)&&rest.length<=3)
  assert.ok(audio.voices.sources<=CAP[2])
  for(let i=0;i<3;i++)frame()
  assert.ok(audio.collapse.contact>0&&audio.loops.live.has('crush'))
})
test('a full mixer releases its quietest tail for a blast and refuses a weaker sound',t=>{
  const {audio,ctx,frame,events}=stage(t),{voices}=audio
  for(let i=0;voices.sources+2<=voices.cap;i++){
    const voice=voices.open({kind:'filler'+i,level:.2+i*.001,fade:9})
    voices.take(voice,'knock');voices.take(voice,'slam')
  }
  const [quietest]=events()
  assert.ok(!voices.admit({kind:'hiss',level:.1,sources:1,most:3},ctx.currentTime))
  audio.play('blast',vec(0,1,-12),9.65)
  frame()
  assert.ok(events().some(v=>v.kind==='blast'))
  assert.ok(!voices.live.has(quietest)&&voices.sources<=voices.cap)
})
test('events too far away to hear cost no sources',t=>{
  const {audio,ctx,frame}=stage(t),before=ctx.nodes.length
  for(let i=0;i<40;i++)audio.play('spark',vec(i,1,-900),1)
  audio.play('casualty',vec(0,1,-4),1)
  frame()
  assert.equal(audio.voices.sources,0)
  assert.ok(ctx.nodes.length-before<6)
})
test('consecutive blasts never use the same recordings',t=>{
  const {audio,frame,events}=stage(t),used=[]
  for(let i=0;i<8;i++){
    audio.play('blast',vec(0,1.7,-20),9.65)
    frame()
    used.push([...events().at(-1).parts].map(p=>p.node.buffer))
    frame(false,8)
  }
  for(let i=1;i<used.length;i++)assert.ok(!used[i].some(buffer=>used[i-1].includes(buffer)))
})

test('slow motion bends sounds that already play and the filter over the world, then releases both',t=>{
  const {audio,arena,frame,events}=stage(t)
  arena.response.units=[{kind:'patrol',p:vec(0,1,-20),hp:50}]
  audio.play('collapse',vec(0,20,-40),14,{materialMass:2000})
  audio.play('click')
  frame()
  const world=events().find(v=>v.kind==='collapse'),menu=events().find(v=>v.kind==='click')
  const speed=voice=>[...voice.parts].map(p=>p.node.playbackRate?.value/p.base).filter(Number.isFinite)
  for(let i=0;i<20;i++)frame()
  const siren=audio.loops.live.get('siren').node.playbackRate
  const normal=siren.value
  for(let i=0;i<50;i++)frame(true)
  assert.ok(speed(world).length&&speed(world).every(x=>Math.abs(x-SLOW)<.02))
  assert.ok(speed(menu).every(x=>Math.abs(x-1)<.001))
  assert.ok(Math.abs(siren.value/normal-SLOW)<.03)
  assert.ok(audio.mix.tone.frequency.value<2200)
  for(let i=0;i<150;i++)frame(false)
  assert.ok(speed(world).every(x=>Math.abs(x-1)<.02))
  assert.ok(audio.mix.tone.frequency.value>15000)
})
test('in slow motion a distant crash takes longer to arrive',t=>{
  const {audio,ctx,frame,events}=stage(t)
  frame(true)
  audio.play('blast',vec(0,1.7,-343),9.65)
  frame(true)
  assert.ok(Math.abs(Math.min(...starts(events().at(-1)))-ctx.currentTime-1/SLOW)<.01)
})

test('pausing stops every source, forgets queued events and leaves menus audible',t=>{
  const {audio,ctx,frame}=stage(t)
  audio.play('blast',vec(0,1,-300),9.65)
  audio.play('collapse',vec(0,20,-60),14)
  frame()
  assert.ok(ctx.playing.size>4)
  audio.play('blast',vec(0,1,-30),9.65)
  audio.pause()
  assert.equal(audio.pending.length,0)
  ctx.advance(.2)
  assert.equal(ctx.playing.size,0)
  audio.play('click')
  assert.equal(ctx.playing.size,2)
  frame()
  assert.ok(audio.loops.live.size>0)
})
test('mute and volume reach the output, and a muted mixer starts nothing',t=>{
  const {audio,ctx,frame}=stage(t),{gain}=audio.mix.master
  ctx.advance(1)
  assert.ok(Math.abs(gain.value-.85)<.001)
  audio.configure({volume:.4})
  ctx.advance(1)
  assert.ok(Math.abs(gain.value-.34)<.001)
  audio.configure({volume:.4,muted:true})
  ctx.advance(1)
  assert.ok(gain.value<.0001&&ctx.playing.size===0)
  audio.play('blast',vec(0,1,-8),9)
  frame()
  assert.equal(ctx.playing.size,0)
})
test('events are dropped while the browser holds the audio clock at rest',t=>{
  const {audio,ctx}=stage(t)
  for(let i=0;i<90;i++){
    audio.play('blast',vec(i,1,-30),9)
    audio.update(ear,view,0,false,false,false,city(),{})
  }
  assert.ok(audio.voices.live.size<=5&&audio.pending.length===0)
  assert.ok(ctx.playing.size<=CAP[2]+8)
})
test('events are still heard behind the open map, where no mixer update follows',t=>{
  const {audio,ctx,events}=stage(t)
  audio.pause()
  ctx.advance(1)
  audio.play('blast',vec(0,1,-30),9.65)
  assert.ok(events().some(v=>v.kind==='blast'))
})
test('the city gives way to a near blast and comes back',t=>{
  const {audio,frame}=stage(t),{gain}=audio.mix.bed
  assert.equal(gain.value,1)
  audio.play('blast',vec(0,1.7,-10),9.65)
  frame()
  for(let i=0;i<10;i++)frame()
  assert.ok(gain.value<.4)
  for(let i=0;i<300;i++)frame()
  assert.ok(gain.value>.95)
})
test('streets hum less once their cars are wrecks, and the wind replaces them with height',t=>{
  const {audio,arena,frame}=stage(t)
  const level=name=>audio.loops.live.get(name)?.last.level??0
  const settle=()=>{for(let i=0;i<40;i++)frame()}
  arena.cars=Array.from({length:12},(_,i)=>({p:vec(i*9-50,1,-70),velocity:9,sign:1}))
  settle()
  const busy=level('hum')
  arena.cars.forEach(car=>{car.wrecked=true})
  settle()
  assert.ok(level('hum')<busy*.5)
  const calm=level('wind')
  audio.eye=ear
  ear.y=180
  settle()
  ear.y=1.7
  assert.ok(level('wind')>calm*2)
})

test('the output curve is transparent for quiet sound and can never clip',()=>{
  assert.ok([-.5,-.1,0,.3,.6].every(x=>saturate(x)===x))
  assert.ok([1,3,50,-1,-80].every(x=>Math.abs(saturate(x))<=CEILING))
  const shape=curve()
  assert.ok(shape.every((v,i)=>Math.abs(v)<=CEILING&&(i===0||v>=shape[i-1])))
})
