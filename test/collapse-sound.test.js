import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,FORWARD} from '../src/game/common.js'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {AudioFX} from '../src/game/audio.js'
import {CAP} from '../src/game/audio-voices.js'
import {Collapse} from '../src/game/audio-collapse.js'
import {loops,oneShots,painter,paint} from '../src/game/audio-textures.js'
import {FakeAudioContext,installAudio} from './helpers/fake-audio.js'

const ear={eye:vec(0,1.7,0),dir:FORWARD.clone(),towers:[]}
const chunk=(extra={})=>({p:vec(0,40,-60),velocity:vec(0,-6,0),spin:0,s:vec(26,30,26),materialMass:2400,...extra})

test('a collapse groans, roars, crashes and settles in the order the structure fails',()=>{
  const bed=new Collapse(),piece=chunk({foot:{},velocity:vec(1.2,-.8,0)}),arena={falling:[piece],rubble:new Set()}
  let t=0
  const run=seconds=>{let layers;for(const end=t+seconds;t<end;t+=.04)layers=bed.step(ear,arena,t);return layers}
  // It pivots on its last columns.
  const groan=bed.step(ear,arena,0).strain
  assert.ok(groan&&groan.p===piece.p&&groan.size>5)
  const leaning=run(.6)
  // It lets go.
  piece.foot=null
  piece.free=true
  piece.velocity.set(1,-11,0)
  assert.equal(run(1.2).strain,null)
  const falling=run(1)
  assert.ok(falling.roar>leaning.roar*3&&falling.crush<.05)
  // It lands and breaks up.
  arena.falling.length=0
  for(let i=0;i<8;i++)bed.hit(vec(i,1,-58),3200,58)
  const crash=run(.08)
  assert.ok(crash.crush>.6)
  const after=run(1.6)
  assert.ok(after.roar<.05&&after.crush<crash.crush*.2&&after.grit>.3)
  const rest=run(20)
  assert.ok(rest.roar===0&&rest.crush===0&&rest.grit===0)
})
test('mass, speed and distance decide how loud the fall is',()=>{
  const level=(mass,speed,distance,load)=>{
    const bed=new Collapse(),arena={falling:[chunk({materialMass:mass,load,velocity:vec(0,-speed,0),p:vec(0,1.7,-distance)})]}
    let layers
    for(let t=0;t<4;t+=.04)layers=bed.step(ear,arena,t)
    return layers.roar
  }
  const usual=level(2000,8,60)
  assert.ok(level(3800,8,60)>usual*1.3)
  assert.ok(level(2000,12,60)>usual*1.5)
  assert.ok(level(2000,8,500)<usual*.5&&level(2000,8,500)>usual*.1)
  assert.equal(level(2000,0,60),0)
  // Floors it has flattened and carries along count like its own mass.
  assert.equal(level(2000,8,60,1800),level(3800,8,60))
})
test('steel groans while a block rests on floors that yield, and not in free fall',()=>{
  const strain=state=>new Collapse().step(ear,{falling:[chunk(state)]},0).strain
  assert.ok(strain({loaded:true}))
  assert.equal(strain({}),null)
})
// A piece of a bridge that sinks at once is gone before it has become loud.
test('the roar of a piece that is gone at once dies away where it fell',()=>{
  for(const mass of [60,200,600,2400,9000])for(const life of [1,4,12]){
    const bed=new Collapse(),piece=chunk({materialMass:mass,p:vec(30,20,-60)}),arena={falling:[piece],rubble:new Set()}
    const heard=[],loops={set:(name,spec)=>{if(name==='roar'&&spec.level*spec.from.level>0)heard.push(spec)}}
    for(let i=0;i<80;i++){
      if(i===life)arena.falling.length=0
      const layers=bed.step(ear,arena,i*.066)
      assert.ok(layers.at||layers.falling||!layers.roar)
      bed.play({...ear,right:vec(1,0,0)},loops,layers,1)
    }
    assert.ok(heard.every(spec=>spec.from.pan>.1&&spec.from.distance>50))
  }
})
test('a contact without a valid place is silent and does not stop the frame',()=>{
  const bed=new Collapse(),loops={set:(name,spec)=>assert.equal(spec.level*spec.from.level,0)}
  bed.hit(vec(NaN,0,0),4000,20)
  bed.play(ear,loops,bed.step(ear,{falling:[]},0),1)
})
test('a distant fall reaches the ear as late as its crash',t=>{
  const {ctx,restore}=installAudio(new FakeAudioContext())
  t.after(restore)
  const audio=new AudioFX()
  audio.configure({volume:1});audio.unlock();audio.paint()
  const arena={city:{towers:[]},falling:[chunk({p:vec(0,30,-343)})],rubble:new Set()}
  let onset=null
  for(let i=0;i<150;i++){
    ctx.advance(1/60)
    audio.update(ear.eye,ear.dir,0,false,false,false,arena,{})
    const roar=audio.loops.live.get('roar')
    if(onset===null&&roar?.gain.gain.value>.001)onset=ctx.currentTime
  }
  assert.ok(onset>.98&&onset<1.3)
  audio.pause()
})

test('a real tower collapse stays within the source budget and releases everything afterwards',async t=>{
  await Physics.ready()
  const {ctx,restore}=installAudio(new FakeAudioContext())
  t.after(restore)
  const audio=new AudioFX(),eye=vec(3,8,82),heard=new Set()
  audio.configure({volume:1});audio.unlock();audio.paint()
  const arena=new Arena('free',(kind,p,size=1,dir=null,obj=null)=>{
    if(kind==='slabLand')audio.landing(p,size,eye)
    else audio.play(kind,p,size,obj)
  })
  t.after(()=>arena.dispose())
  const target=arena.city.towers.find(b=>Math.hypot(b.x-28,b.z-28)<3)
  arena.blast(vec(target.x,10,target.z+target.d*.4),21)
  arena.blast(vec(target.x,10,target.z-target.d*.4),21)
  let most=0
  for(let i=0;i<260;i++){
    arena.step(stepSize,{origin:eye,dir:FORWARD,weapon:0,fire:false})
    ctx.advance(stepSize)
    audio.update(eye,FORWARD,0,false,false,false,arena,{fires:[],chips:[],contacts:[]})
    most=Math.max(most,audio.voices.sources)
    for(const voice of audio.voices.live)heard.add(voice.kind)
  }
  assert.ok(most>4&&most<=CAP[2])
  assert.ok(heard.has('blast')&&['collapse','impact','slabLand','crushFront'].some(kind=>heard.has(kind)))
  audio.pause()
  ctx.advance(.2)
  assert.equal(ctx.playing.size,0)
  assert.equal(audio.voices.sources,0)
})

test('every recording is finite, bounded and ends in silence, and no two takes match',()=>{
  const bank={},ctx=new FakeAudioContext()
  for(const _ of painter(ctx,bank,4711));
  for(const [name,entry] of Object.entries(oneShots)){
    assert.equal(bank[name].length,entry.count,name)
    const peaks=bank[name].map(buffer=>{
      const data=buffer.getChannelData(0)
      assert.ok(data.every(v=>Number.isFinite(v)&&Math.abs(v)<=1),name)
      assert.ok(Math.abs(data.at(-1))<.002,name)
      return data.slice(0,4000).join()
    })
    assert.equal(new Set(peaks).size,entry.count,name)
  }
  assert.equal(bank.street.numberOfChannels,2)
})
test('continuous textures close their loop without a click',()=>{
  for(const [name,entry] of Object.entries(loops)){
    if(name==='air')continue
    const data=paint(entry),n=data.length
    let step=0
    for(let i=1;i<n;i++)step=Math.max(step,Math.abs(data[i]-data[i-1]))
    assert.ok(Math.abs(data[0]-data[n-1])<=step,name)
  }
})
