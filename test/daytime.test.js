import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seeded,vec} from '../src/game/common.js'
import {CHANGE,Daytime,between} from '../src/game/daytime.js'
import {AUTO,choices,lightOf,lighting,looks} from '../src/game/looks.js'
import {defaults,restore} from '../src/game/settings.js'
import {createWeather} from '../src/game/weather.js'

const STEP=1/60
function run({random=()=>.99,mode='free',dead=[],fixed=-1}={}){
  const told=[]
  const arena={time:0,random,score:{mode},heard:told,city:{towers:[]},response:{units:[],fixed,lines:{dead:id=>dead.includes(id)}},
    emit(kind,p,size,dir,obj){if(kind==='notice')told.push({at:this.time,...obj})}}
  const player={eye:vec(0,1.8,0)},day=new Daytime(arena,player)
  arena.daytime=day
  day.follow('auto')
  const go=(seconds,seen)=>{for(let i=0;i<seconds*60;i++){arena.time+=STEP;day.step(STEP);seen?.(arena)}}
  return {arena,day,player,go,told}
}
// When each look began, counted from the middle of its change.
function course(r,seconds){
  const list=[]
  r.go(seconds,({look,time})=>{if(list.at(-1)?.look!==look)list.push({look,at:Math.round(time)})})
  return list
}

test('A run begins with five minutes of clear daylight, then evening, night, a morning after rain and day again',()=>{
  const r=run(),half=Math.round(CHANGE/2)
  r.go(299.9,({look,light})=>assert.ok(look==='day'&&!light))
  const list=course(r,1000)
  assert.deepEqual(list.map(a=>a.look),['day','gold','night','rain','day','gold'])
  assert.deepEqual(list.slice(1).map(a=>a.at-half).map(t=>Math.round(t/10)*10),[300,450,690,840,1140])
})
test('Nothing jumps: the numbers slide, and the sun changes its place while it is hidden',()=>{
  const r=run({random:()=>.1})
  let last=lightOf(r.arena),most=0,turns=0
  r.go(1100,arena=>{
    const light=lightOf(arena),all=a=>[...a.climate,a.night,a.storm]
    all(light).forEach((v,i)=>{most=Math.max(most,Math.abs(v-all(last)[i]))})
    if(light.sun!==last.sun){turns++;assert.ok(light.climate[3]===0&&last.climate[3]===0,'the sun jumps in full view')}
    assert.ok(looks.some(a=>a.id===arena.look)&&lighting(arena.look).id===light.id)
    last=light
  })
  assert.equal(turns,5)
  assert.ok(most<.0025,'a jump of '+most)
  // The ends of a change are the looks themselves, down to the last number.
  for(const [share,look] of [[0,'gold'],[1,'night']]){
    const {climate,night,storm}=between(lighting('gold'),lighting('night'),share)
    assert.deepEqual({climate,night,storm},{climate:lighting(look).climate,night:lighting(look).night,storm:lighting(look).storm})
  }
})
test('A thunderstorm comes at most once in a round, never in the first five minutes, and not in every round',()=>{
  let rounds=0,storms=0
  const places=new Set()
  for(let seed=1;seed<=12;seed++){
    const list=course(run({random:seeded(seed)}),4000)
    for(const [i,a] of list.entries())if(a.look==='storm'){
      assert.ok(a.at>=300)
      places.add(list[i-1].look+' '+list[i+1]?.look)
      if(list[i+1])assert.ok(Math.abs(list[i+1].at-a.at-120)<2)
    }
    const days=list.map((a,i)=>a.look==='day'?i:-1).filter(i=>i>=0)
    for(let i=1;i<days.length;i++){
      const here=list.slice(days[i-1],days[i]).filter(a=>a.look==='storm').length
      assert.ok(here<=1)
      rounds++;storms+=here
    }
  }
  assert.ok(storms>rounds*.4&&storms<rounds*.8,storms+' storms in '+rounds+' rounds')
  assert.deepEqual([...places].filter(a=>!a.includes('undefined')).sort(),['day gold','night rain'])
  const same=seed=>JSON.stringify(course(run({random:seeded(seed)}),3000))
  assert.equal(same(5),same(5))
})
test('Time stands still in time attack and while a look is chosen',()=>{
  const rush=run({mode:'rush'})
  rush.go(600)
  assert.ok(rush.arena.look==='day'&&!rush.arena.light&&!rush.told.length)
  const r=run()
  r.go(330)
  const {left}=r.day
  assert.deepEqual(r.day.follow('storm'),{look:'storm',light:null})
  r.go(500)
  assert.ok(r.arena.look==='storm'&&!r.arena.light&&r.day.left===left)
  assert.equal(r.day.follow('auto').look,'gold')
})
test('What a change means for the hunt is told once, and a change without an effect says nothing',()=>{
  const r=run({random:()=>.4})
  r.go(1100)
  assert.deepEqual(r.told.map(a=>a.text),['Night falls','A storm comes in','The storm is over','The mist lifts'])
  assert.match(r.told[1].sub,/Helicopters stay on the ground/)
  assert.ok(r.told.every(a=>a.tone==='info'&&a.sub))
  // Without a command post there are no helicopters that could stay on the ground.
  const later=run({random:()=>.4,dead:['command']})
  later.go(1100)
  assert.ok(later.told.length===4&&!later.told.some(a=>/elicopter/.test(a.sub)))
  const calm=run({fixed:0})
  calm.go(1100)
  assert.equal(calm.told.length,0,'there is nobody who could see less')
})
test('Rain follows the clouds into a storm and stops before they open again',()=>{
  const r=run({random:()=>.1}),weather=createWeather(r.arena,r.player),seen={}
  let most=0,last=0
  r.go(300+CHANGE+120+CHANGE,({light})=>{
    weather.step(STEP)
    most=Math.max(most,Math.abs(weather.rain-last))
    last=weather.rain
    if(light?.to.id==='storm'&&light.share<.5)seen.before=weather.rain
    if(light?.to.id==='storm')seen.full=weather.storm
    if(light?.from.id==='storm'&&light.share>.55)seen.after=Math.max(seen.after??0,weather.rain)
  })
  assert.ok(seen.before===0&&seen.full>.95&&seen.after===0,JSON.stringify(seen))
  assert.ok(most<.01)
})
test('The clock can be put to any moment, and says nothing on the way',()=>{
  const r=run(),walked=run()
  walked.go(475)
  r.day.at(475)
  const {look,light}=r.day.follow('auto'),there=lightOf(walked.arena)
  assert.ok(look===walked.arena.look&&light.to.id===there.to.id&&Math.abs(light.share-there.share)<.01)
  assert.equal(r.told.length,0)
  r.day.at(0)
  assert.deepEqual(r.day.follow('auto'),{look:'day',light:null})
})
test('The light that changes by itself is the sixth choice and the default',()=>{
  assert.deepEqual(choices.map(a=>a.id),[...looks.map(a=>a.id),AUTO])
  assert.equal(defaults.look,AUTO)
  assert.equal(lighting(AUTO).id,'day')
})
test('Records of older versions get it once if they say daylight, every other choice is kept',()=>{
  assert.equal(restore({look:'day',quality:'high'}).look,AUTO)
  for(const look of ['gold','rain','night','storm'])assert.equal(restore({look}).look,look)
  assert.equal(restore({look:'fog'}).look,AUTO)
  // What is saved from now on counts, daylight too.
  const saved=JSON.parse(JSON.stringify({...restore({look:'day'}),look:'day'}))
  assert.equal(restore(saved).look,'day')
  assert.equal(restore({...saved,look:AUTO}).look,AUTO)
})
