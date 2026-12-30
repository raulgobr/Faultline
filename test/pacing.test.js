import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FrameBudget} from '../src/game/performance.js'
import {CardClock} from '../src/game/card.js'

// One displayed frame: `ms` long, with `sim` and `draw` of processor time.
// `card` is how long the graphics card took, or null without fences.
function frames(b,n,ms,{sim=4,draw=3,card=null,quality='auto'}={}){
  for(let i=0;i<n;i++){
    b.record(sim,draw)
    if(card!==null)b.observe(card>ms*.8,card)
    b.sample(ms/1000,quality==='auto')
    b.settings(quality)
  }
}
const seconds=(b,time,ms,load)=>frames(b,Math.round(time*1000/ms),ms,load)
const fresh=(quality='auto',...rest)=>{const b=new FrameBudget();b.settings(quality,...rest);return b}
// A display with a fixed beat, and a graphics card whose time follows the
// number of pixels. One finished image may wait while the next is drawn.
const weights={high:1,medium:.62,low:.36}
function machine(b,{card=8,sim=4,draw=3,time=10,hz=60,watch=()=>{}}={}){
  const beat=1000/hz
  let start=0,ready=0,before=0
  while(start<time*1000){
    const {scale,quality}=b.settings('auto')
    const own=typeof card==='function'?card(start/1000):card
    const gpu=.6+own*scale*scale*weights[quality],cpu=sim+draw
    b.record(sim,draw)
    before=ready
    ready=Math.max(ready,start+cpu)+gpu
    const next=Math.ceil(Math.max(start+cpu,before,start+1)/beat-1e-9)*beat,ms=next-start
    b.sample(ms/1000,true)
    b.observe(ready>next,ready-start-cpu)
    start=next
    watch(b.settings('auto'),start/1000,ms)
  }
}

test('FPS follows real display times, including stalls',()=>{
  const b=fresh()
  frames(b,1,580)
  assert.equal(b.fps,2)
  assert.equal(b.level+b.load,0)
  frames(b,58,1000/60)
  assert.equal(b.fps,60)
  frames(b,60,1000/18,{quality:'high'})
  assert.equal(b.fps,18)
})

test('A single hitch changes nothing, sustained pressure does',()=>{
  const b=fresh()
  for(let i=0;i<8;i++){
    seconds(b,2,1000/60)
    frames(b,1,280)
  }
  assert.equal(b.level+b.load,0)
  seconds(b,2,40)
  assert.ok(b.level>0)
})

test('A busy graphics card loses pixels before it loses a quality tier',()=>{
  const b=fresh(),seen=[]
  machine(b,{card:90,time:20,watch:now=>{
    const last=seen.at(-1)
    if(!last||last.scale!==now.scale||last.quality!==now.quality)seen.push(now)
  }})
  assert.ok(seen.length>2&&seen.length<=5,seen.length+' sizes')
  for(let i=1;i<seen.length;i++){
    assert.ok(seen[i].scale===seen[i-1].scale||seen[i].quality===seen[i-1].quality,'one thing at a time')
  }
  const tier=seen.findIndex(s=>s.quality!=='high')
  assert.ok(tier>0&&seen[tier-1].scale<=.64)
  assert.equal(b.load,0)
})

test('A busy processor keeps every pixel and simplifies the simulation',()=>{
  for(const load of [{sim:29,draw:3},{sim:10,draw:22}]){
    const b=fresh()
    for(let i=0;i<20;i++){
      frames(b,28,1000/28,{...load,card:6})
      const now=b.settings('auto')
      assert.equal(now.scale,1)
      assert.equal(now.quality,'high')
    }
    assert.equal(b.load,2)
    const {detail,lod}=b.settings('auto')
    assert.equal(detail,0)
    assert.equal(lod,'low')
    seconds(b,30,1000/60,{card:6})
    assert.equal(b.load,0)
  }
})

test('Work that is longer than one beat is the reason for half the display rate',()=>{
  // Steps and drawing take 18 ms, so every second beat is missed.
  const b=fresh(),scales=[]
  const run=time=>{
    for(let i=0;i<time*30;i++){
      frames(b,1,1000/30,{sim:12,draw:6,card:30})
      scales.push(b.settings('auto').scale)
    }
  }
  run(2.6)
  assert.ok(b.settings('auto').detail<2&&scales.every(s=>s===1))
  // Once there is nothing left to ease, a busy card is offered fewer pixels.
  run(2)
  assert.ok(scales.some(s=>s<1))
})
test('A stall inside the simulation is charged to the processor even among quick frames',()=>{
  const b=fresh()
  for(let i=0;i<40;i++){
    frames(b,4,1000/60,{card:5})
    frames(b,1,120,{sim:100,card:5})
  }
  assert.equal(b.settings('auto').scale,1)
  assert.ok(b.load>0)
})

test('The image size settles instead of swinging, on fast and slow cards',()=>{
  for(const card of [4,14,19,24,33,60]){
    const b=fresh()
    let changes=0,last=1,late=0
    machine(b,{card,time:600,watch:(now,t,ms)=>{
      const size=now.scale+now.quality
      if(last!==1&&size!==last)changes++
      last=size
      if(t>60&&ms>22)late++
    }})
    assert.ok(changes<=6,card+' ms card: '+changes+' changes in ten minutes')
    assert.ok(late<60*12,card+' ms card: '+late+' late frames')
    if(card<=14)assert.equal(changes,0)
  }
})

test('Repeated explosions do not make the image pump',()=>{
  const b=fresh()
  let changes=0,last
  machine(b,{card:t=>t%15<4?26:9,time:600,watch:now=>{
    if(last!==undefined&&now.scale!==last)changes++
    last=now.scale
  }})
  assert.ok(changes<=14,changes+' changes in ten minutes')
})

test('After the load ends, the full image returns',()=>{
  const b=fresh()
  machine(b,{card:30,time:12})
  assert.ok(b.level>0)
  machine(b,{card:5,time:60})
  assert.equal(b.level,0)
})

test('Nothing changes in the first second after a camera cut',()=>{
  const b=fresh()
  let last=b.settings('auto').scale
  for(let i=0;i<20;i++){
    b.cut()
    let t=0
    while(t<1){frames(b,1,70,{card:68});t+=.07}
    assert.equal(b.settings('auto').scale,last)
  }
  seconds(b,1.4,70,{card:68})
  assert.ok(b.settings('auto').scale<last)
})

test('When neither side is busy, one smaller size is tried and taken back if it does not help',()=>{
  const b=fresh(),idle={sim:4,draw:3,card:3}
  seconds(b,2.6,1000/30,idle)
  assert.equal(b.level,1)
  seconds(b,3,1000/30,idle)
  assert.equal(b.level,0)
  seconds(b,60,1000/30,idle)
  assert.equal(b.level,0)
  // A slow browser compositor does profit.
  const c=fresh()
  seconds(c,2.6,1000/30,idle)
  seconds(c,4,1000/50,idle)
  assert.equal(c.level,1)
})

test('A smaller image that wins no time is taken back, although the card seems busy',()=>{
  // A driver thread without a free core holds the fences back, whatever the
  // size of the image.
  const b=fresh(),changes=[]
  let small=0,last=1
  for(let t=0;t<600;t+=.18){
    frames(b,3,60,{card:58})
    const {scale,quality}=b.settings('auto')
    assert.equal(quality,'high')
    if(scale!==last)changes.push(t)
    if(scale<1)small+=.18
    last=scale
  }
  assert.ok(changes[0]<3&&changes[1]-changes[0]<3,'tried and taken back at '+changes.slice(0,2))
  assert.ok(changes.length<=12,changes.length+' changes in ten minutes')
  assert.ok(small<15,small.toFixed(0)+' seconds with a small image')
  assert.equal(b.load,2)
})
test('A trial ends when the renderer or the quality changes under it',()=>{
  const b=fresh()
  seconds(b,1.2,60,{card:58})
  assert.ok(b.trial&&b.level>0)
  b.settings('auto',true)
  assert.ok(!b.trial&&b.level===0)
  for(let i=0;i<80;i++){b.record(4,60);b.sample(.066,true);b.settings('auto',true)}
  assert.ok(b.settings('auto',true).scale<1)
})
test('A slow card gets its smaller image even when the scene grows heavier in that moment',()=>{
  for(const at of [1,1.4,1.8,2.2,3]){
    const b=fresh()
    machine(b,{card:t=>t<at?30:75,time:40})
    assert.ok(b.settings('auto').scale<=.64,'heavier after '+at+' s: scale '+b.settings('auto').scale)
  }
})

test('A 50 Hz screen and a chosen quality are left alone',()=>{
  const b=fresh()
  seconds(b,30,20,{card:8})
  assert.equal(b.level+b.load,0)
  for(const quality of ['high','medium','low']){
    const c=fresh(quality)
    seconds(c,10,90,{quality,card:80})
    const now=c.settings(quality)
    assert.deepEqual([now.scale,now.quality],[1,quality])
    assert.equal(c.fps,11)
  }
  assert.equal(fresh('auto',false,'medium').settings('auto',false,'medium').quality,'medium')
})

test('The software renderer trades pixels unless the simulation is the slow part',()=>{
  const b=fresh('low',true)
  for(let i=0;i<60;i++){b.record(4,60);b.sample(.066,true);b.settings('low',true)}
  assert.ok(b.settings('low',true).scale<1)
  const c=fresh('low',true)
  for(let i=0;i<60;i++){c.record(60,4);c.sample(.066,true);c.settings('low',true)}
  assert.equal(c.settings('low',true).scale,1)
})

test('Fences tell whether the card is behind, and never pile up',()=>{
  let signaled=false,made=0,deleted=0
  const gl={SYNC_GPU_COMMANDS_COMPLETE:1,SYNC_STATUS:2,SIGNALED:3,isContextLost:()=>false,
    fenceSync(){made++;return {}},deleteSync(){deleted++},getSyncParameter:()=>signaled?3:0}
  const card=new CardClock(gl)
  assert.equal(card.waiting(),false)
  for(let i=0;i<10;i++){card.submitted();assert.equal(card.waiting(),true)}
  assert.ok(made<=4)
  signaled=true
  assert.equal(card.waiting(),false)
  assert.equal(made,deleted)
  card.submitted()
  gl.isContextLost=()=>true
  assert.equal(card.waiting(),false)
})
