import {test} from 'node:test'
import assert from 'node:assert/strict'
import {CHANGE,Daytime,between} from '../src/game/daytime.js'
import {lighting,looks} from '../src/game/looks.js'
import {seeded} from '../src/game/common.js'
import {glareOf,partsOf} from '../src/render/environment.js'
import {skies} from '../src/render/environment-data.js'
import {paintedSkies} from '../src/render/environment-night.js'
import {METERS,meterFor} from '../src/render/post-exposure.js'
import {GRADES,gradeFor} from '../src/render/post-tone.js'
import {darkFor} from '../src/game/software-sprites.js'
import {alive} from './helpers/webgl.js'
import {smallArena,smallEffects,smallRenderer,smallView} from './helpers/scene.js'

// How one look turns into the next on the screen. The plan is in daytime.test.js.
const all={...skies,...paintedSkies},luma=c=>c[0]*.2126+c[1]*.7152+c[2]*.0722
const PAIRS=[['day','gold'],['gold','night'],['night','rain'],['rain','day'],['day','storm'],['storm','gold'],['night','storm'],['storm','rain']]

test('The sky between two skies shows as much of either as the clock says, gets darker or brighter in even steps, and ends as the next one',()=>{
  for(const [from,to] of PAIRS){
    const a=all[from],b=all[to],[low,high]=[luma(a.sh[0]),luma(b.sh[0])]
    assert.deepEqual(partsOf(a,b,0),[1,0])
    assert.deepEqual(partsOf(a,b,1),[0,1])
    for(let share=.05;share<1;share+=.05){
      const [x,y]=partsOf(a,b,share),level=low*x+high*y
      assert.ok(Math.abs(Math.log(level)-Math.log(low)*(1-share)-Math.log(high)*share)<1e-9,from+' '+to)
      assert.ok(Math.abs(high*y/level-share)<1e-9)
    }
  }
})
test('The sun in the picture of a sky is only seen while its light falls on the city',()=>{
  for(const [from,to] of PAIRS){
    const at=share=>glareOf(all[from],all[to],share,between(lighting(from),lighting(to),share).sunny),[low,,high]=at(0)
    assert.ok(Math.abs(low/luma(all[from].sh[0])-high/luma(all[to].sh[0]))<1e-9&&low>luma(all[from].horizon)*1.2)
    assert.deepEqual([0,.5,1].map(share=>[at(share)[1],at(share)[3]]),[[1,0],[0,0],[0,1]])
    assert.ok(at(.3)[1]>0&&at(.3)[3]===0&&at(.7)[1]===0&&at(.7)[3]>0)
  }
})
test('Exposure and colours of the picture slide from one look to the other',()=>{
  for(const [from,to] of PAIRS){
    const at=share=>between(lighting(from),lighting(to),share),near=(a,b)=>Object.keys(b).every(k=>[b[k]].flat().every((v,i)=>Math.abs([a[k]].flat()[i]-v)<1e-9))
    assert.ok(near(meterFor(at(0)),METERS[from])&&near(meterFor(at(1)),METERS[to]))
    assert.ok(near(gradeFor(at(0)),GRADES[from])&&near(gradeFor(at(1)),GRADES[to]))
    const half=meterFor(at(.5))
    assert.ok(Math.abs(half.exposure**2-METERS[from].exposure*METERS[to].exposure)<1e-9)
  }
})
test('The simple renderer draws its veil over the city little by little',()=>{
  const at=(from,to,share)=>darkFor({look:share<.5?from:to,light:between(lighting(from),lighting(to),share)}),night=darkFor({look:'night'})
  assert.equal(at('day','gold',.5),null)
  assert.deepEqual(at('gold','night',1),night)
  assert.deepEqual(at('night','storm',1),darkFor({look:'storm'}))
  const thick=share=>parseInt(at('gold','night',share).veil.slice(7),16)
  assert.ok(thick(0)===0&&thick(.5)>80&&thick(.5)<100&&thick(.9)>thick(.5))
  assert.equal(at('night','rain',.2).veil.slice(0,7),night.veil.slice(0,7))
})

// A whole round in front of the renderer, four pictures a second.
const STEP=.25
function round(random){
  const {gl,renderer}=smallRenderer(),arena=smallArena(),fx=smallEffects(),view=smallView()
  while(!renderer.geometry.nursery.done)renderer.geometry.nursery.step(50)
  arena.random=random
  const day=new Daytime(arena,{eye:view.eye})
  arena.emit=()=>{}
  day.at(298)
  const picture=dt=>{
    arena.time+=dt
    day.auto=true
    day.step(dt)
    gl.draws.length=0
    renderer.render(arena,{...view,...day.follow('auto')},fx)
    return gl.draws.length
  }
  return {gl,renderer,arena,day,picture}
}
test('A round of looks has no cut, no heavy picture and leaves nothing behind',()=>{
  const {gl,renderer,day,picture}=round(()=>.1),{frame}=renderer
  for(let i=0;i<4;i++)picture(STEP)
  // Unused shader objects belong to the browser's garbage collector.
  const alone=()=>({...alive(gl),Shader:0}),held=alone(),linked=gl.calls.linkProgram,looksSeen=new Set()
  // The first picture of a city and the near shadows every other time are not the change.
  let usual=0
  for(let i=0;i<4;i++)usual=Math.max(usual,picture(STEP))
  let most=0,turns=0,last=frame.sun.clone(),pictures=0,blocks=0
  const {schedule}=renderer.cityLight,pick=schedule.pick.bind(schedule)
  schedule.pick=(...a)=>{const jobs=pick(...a);blocks=Math.max(blocks,jobs.length);return jobs}
  for(let t=0;t<900;t+=STEP){
    // Where nothing changes the clock may run.
    if(!day.to&&day.left>2)day.left=2
    const draws=picture(STEP)
    pictures++
    most=Math.max(most,draws-usual)
    assert.ok(!frame.cut,'a cut at '+day.look)
    looksSeen.add(renderer.look.id)
    if(!frame.sun.equals(last)){
      turns++
      assert.ok(luma(frame.sunColor)===0,'the shadows jump in full view')
      last=frame.sun.clone()
    }
    if(looksSeen.size===5&&day.look==='day'&&!day.to)break
  }
  assert.equal(looksSeen.size,5)
  assert.ok(turns===5,turns+' turns of the sun')
  assert.ok(most<=12,most+' draws more than usual in one picture')
  assert.ok(blocks>0&&blocks<=5,blocks+' blocks of light in one picture')
  assert.deepEqual(alone(),held)
  assert.equal(gl.calls.linkProgram,linked,'nothing is compiled on the way')
  assert.deepEqual(gl.errors,[])
  assert.ok(pictures>5*CHANGE/STEP-20,pictures+' pictures')
})
test('Whoever closes the map in the middle of a change finds the light of this moment, and no cut',()=>{
  const {gl,renderer,day,picture}=round(()=>.9),{frame,environment}=renderer
  picture(STEP)
  while(!day.to)day.step(STEP)
  picture(12)
  assert.ok(!frame.cut&&renderer.look.share>.15&&environment.texture===environment.filter.mixed)
  assert.ok(renderer.ridgeDue===false)
  picture(STEP)
  const noon=frame.sun.clone()
  picture(15)
  assert.ok(!frame.cut&&renderer.look.share>.56&&!frame.sun.equals(noon)&&renderer.ridgeDue===false,'its shadows are there at once')
  assert.deepEqual(gl.errors,[])
})
test('A look that the player chooses in the middle of a change is there at once',()=>{
  const {renderer,arena,day,picture}=round(seeded(3)),{frame}=renderer
  for(let i=0;i<60;i++)picture(STEP)
  assert.ok(day.to&&renderer.look.to)
  for(const look of ['day','gold','storm']){
    arena.time+=.05
    renderer.render(arena,smallView({look}),smallEffects())
    assert.ok(renderer.look===lighting(look)&&frame.cut,look)
    assert.ok(renderer.environment.texture===renderer.environment.filter.shown)
  }
  // And back into the change.
  picture(STEP)
  assert.ok(frame.cut&&renderer.look.to&&renderer.environment.texture===renderer.environment.filter.mixed)
  picture(STEP)
  assert.ok(!frame.cut)
  assert.ok(looks.length===5)
})
