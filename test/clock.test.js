import {test} from 'node:test'
import assert from 'node:assert/strict'
import {StepClock} from '../src/game/clock.js'
import {seeded} from '../src/game/common.js'

const step=1/60
// Displayed time after each frame: whole steps, minus what is still blended.
function play(clock,intervals,{sim=.004,draw=.003,rate=1}={}){
  let ran=0
  const shown=[],counts=[]
  for(const seconds of intervals){
    const n=clock.advance(seconds,rate)
    ran+=n
    counts.push(n)
    shown.push((ran-1+clock.alpha)*step)
    clock.record(n,n*sim,draw)
  }
  return {shown,counts,moves:shown.slice(1).map((t,i)=>t-shown[i])}
}
// Timestamps as a browser reports them: rounded, on the display's beat.
function display(hz,frames,grain=.001){
  const out=[]
  let last=0
  for(let i=1;i<=frames;i++){
    const t=Math.round(i/hz/grain)*grain
    out.push(t-last)
    last=t
  }
  return out
}

test('Motion is even at 60, 120, 144 and 165 Hz although timestamps are rounded to a millisecond',()=>{
  for(const hz of [50,59.94,60,75,120,143.98,144,165,240]){
    const clock=new StepClock()
    const {moves,counts}=play(clock,display(hz,900))
    const steady=moves.slice(120),beat=1/hz
    const worst=Math.max(...steady.map(m=>Math.abs(m-beat)))
    // Rounded timestamps alone would be off by up to a millisecond.
    assert.ok(worst<beat*.03,hz+' Hz is off by '+(worst*1e6).toFixed(0)+' us')
    if(hz>=59.9)assert.ok(counts.slice(120).every(n=>n<=1),hz+' Hz ran two steps in one frame')
  }
})

test('A 60 Hz display runs one step per frame and shows the newest state without blending',()=>{
  const clock=new StepClock(),random=seeded(3)
  const jitter=Array.from({length:600},()=>1/60+(random()-.5)*.003)
  const {counts}=play(clock,jitter)
  assert.ok(counts.slice(60).every(n=>n===1))
  assert.equal(clock.alpha,1)
  assert.ok(Math.abs(clock.dt-step)<1e-9)
})

test('One slow frame never causes a second one',()=>{
  for(const stall of [.05,.12,.6,3]){
    const clock=new StepClock()
    play(clock,display(60,120))
    const {counts}=play(clock,[stall,step,step,step],{sim:.004})
    assert.ok(counts[0]*.004+.003<.0155,'catching up took '+counts[0]+' steps')
    assert.ok(counts.slice(1).every(n=>n===1))
    assert.ok(clock.dt<=.05)
  }
})

test('An expensive step is followed by a light frame and its price is soon forgotten',()=>{
  const clock=new StepClock()
  play(clock,display(60,120))
  clock.record(1,.07,.003)
  assert.equal(clock.advance(.083),1)
  for(let i=0;i<60;i++){clock.advance(step);clock.record(1,.004,.003)}
  assert.ok(clock.allowance()>=2)
})

test('A collapse that costs more than real time slows the world down and never spirals',()=>{
  for(const sim of [.014,.02,.03,.06]){
    const clock=new StepClock()
    let interval=step,worst=0
    for(let i=0;i<600;i++){
      const n=clock.advance(interval)
      const busy=n*sim+.005
      clock.record(n,n*sim,.005)
      // The next frame appears on the next beat of a 60 Hz display.
      interval=Math.ceil(busy/step-1e-9)*step
      if(i>30)worst=Math.max(worst,interval)
    }
    assert.ok(worst<=Math.ceil((sim+.005)/step)*step+1e-9,sim+' s per step gave '+(worst*1000).toFixed(0)+' ms frames')
  }
})

test('A graphics-bound 30 or 20 FPS still runs the world at full speed',()=>{
  for(const [fps,steps] of [[30,2],[20,3]]){
    const clock=new StepClock()
    play(clock,display(fps,60))
    const {dropped}=clock
    const {counts}=play(clock,display(fps,200))
    assert.ok(counts.slice(1).every(n=>n===steps),fps+' FPS')
    assert.ok(clock.dropped-dropped<step*.1)
  }
})

test('Slow motion blends every frame, and leaving it returns to the newest state smoothly',()=>{
  const clock=new StepClock()
  play(clock,display(60,120))
  const slow=play(clock,display(60,120),{rate:.25})
  assert.ok(slow.moves.every(m=>Math.abs(m-step*.25)<step*.02))
  const back=play(clock,display(60,90))
  assert.ok(back.moves.every(m=>m>step*.9&&m<step*1.06))
  assert.equal(clock.alpha,1)
})

test('A display without a fixed beat keeps its own times, and a pause leaves no backlog',()=>{
  const clock=new StepClock(),random=seeded(8)
  const wild=Array.from({length:400},()=>.009+random()*.012)
  play(clock,wild)
  assert.equal(clock.period,0)
  const total=wild.reduce((a,b)=>a+b,0)
  const again=new StepClock(),{shown}=play(again,wild)
  assert.ok(Math.abs(shown.at(-1)-total)<step*2)
  again.resume()
  assert.equal(again.advance(0),0)
  assert.equal(again.advance(NaN),0)
  assert.equal(again.advance(step),1)
})

test('A display does not stay at half its rate because every late frame runs two steps',()=>{
  const clock=new StepClock(),shown=[]
  let interval=step,lost=0
  for(let i=0;i<620;i++){
    // Thick smoke keeps the graphics card busy for a moment. Afterwards a
    // single step fits into a frame and two do not.
    const card=i>60&&i<140?.03:.01,n=clock.advance(interval)
    clock.record(n,n*.008,.0045)
    interval=Math.ceil(Math.max(card,n*.008+.0045)/step-1e-9)*step
    shown.push(interval)
    if(i===200)lost=clock.dropped
  }
  assert.ok(shown.slice(80,130).every(t=>t>step*1.5),'the smoke is late')
  assert.ok(shown.slice(260).every(t=>t<step*1.01),'and nothing after it')
  assert.ok(clock.dropped-lost<step*8)
})

test('Where the graphics card sets the pace, looking for a way out costs next to nothing',()=>{
  const clock=new StepClock()
  const run=frames=>{
    const before=clock.dropped
    for(let i=0;i<frames;i++){
      const n=clock.advance(1/30)
      clock.record(n,n*.008,.0045)
    }
    return clock.dropped-before
  }
  run(60)
  const lost=run(600)
  assert.ok(lost>0&&lost<20*.02,lost.toFixed(2)+' s lost in 20 s')
})
