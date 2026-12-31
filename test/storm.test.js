import {test} from 'node:test'
import assert from 'node:assert/strict'
import {looks} from '../src/game/looks.js'
import {seeded,vec} from '../src/game/common.js'
import {makeTower} from '../src/game/district.js'
import {createWeather,gustAt} from '../src/game/weather.js'
import {GAP,Strikes,highest,lightAt,tip} from '../src/game/weather-strike.js'

// The entry of the look belongs to the sky. Until it is there, a stand-in.
if(!looks.some(a=>a.id==='storm'))looks.push({id:'storm',name:'Storm',sun:[.36,.62,.7],climate:[.3,1,1,.06],night:.6,storm:1})

const STEP=1/60
function city(look,more={}){
  const heard=[]
  return {time:0,look,heard,revision:0,active:new Set(),changed:new Set(),city:{towers:[]},response:{units:[]},
    wound(){},emit(kind,p,size,dir,obj){heard.push({kind,p,size,obj,at:this.time})},...more}
}
const walker=(p=vec(0,1.8,0))=>({eye:p,yaw:0,craft:null})
function run(arena,weather,seconds,seen){
  for(let i=0;i<seconds*60;i++){arena.time+=STEP;weather.step(STEP);seen?.(weather,arena.time)}
}

test('By day the breeze is the old one and nothing falls',()=>{
  const arena=city('day'),weather=createWeather(arena,walker())
  let wet=0,most=0
  run(arena,weather,90,(w,t)=>{
    wet+=w.rain+w.flash+w.gust+w.storm
    most=Math.max(most,Math.abs(w.wind.x-(2.7+Math.sin(t*.69)*.76)),Math.abs(w.wind.z+.76))
  })
  assert.equal(wet,0)
  assert.ok(most<1e-9,'the smoke over the city would bend another way')
  assert.equal(weather.fallen,0)
  assert.equal(arena.heard.length,0)
})
test('After rain a drizzle comes and goes',()=>{
  const arena=city('rain'),weather=createWeather(arena,walker())
  let dry=0,wet=0,most=0,turns=0,was=false
  run(arena,weather,400,w=>{
    most=Math.max(most,w.rain)
    if(w.rain>.15)wet+=STEP
    if(w.rain===0)dry+=STEP
    if((w.rain>0)!==was){was=!was;turns++}
  })
  assert.ok(most>.2&&most<=.3,'a drizzle, not a downpour: '+most)
  assert.ok(wet>60&&dry>100,`wet ${wet}, dry ${dry}`)
  assert.ok(turns>=5)
  assert.equal(weather.storm,0)
})
test('The storm comes and goes within a few seconds of the look',()=>{
  const arena=city('day'),weather=createWeather(arena,walker())
  run(arena,weather,3)
  arena.look='storm'
  let last=0,jump=0
  run(arena,weather,5,w=>{jump=Math.max(jump,Math.abs(w.rain-last));last=w.rain})
  assert.ok(weather.rain>.7&&weather.storm===1)
  assert.ok(jump<.01,'it fades in')
  arena.look='day'
  run(arena,weather,5)
  assert.ok(weather.rain===0&&weather.storm===0&&weather.gust===0)
  assert.equal(weather.wind.z,-.76)
})
test('A storm blows in gusts, less between the houses than over them',()=>{
  const arena=city('storm'),player=walker(vec(0,1.8,0)),weather=createWeather(arena,player)
  const speeds=[],gusts=[]
  run(arena,weather,120,w=>{speeds.push(Math.hypot(w.wind.x,w.wind.z));gusts.push(w.gust)})
  assert.ok(Math.min(...speeds)>7&&Math.max(...speeds)<21)
  assert.ok(Math.min(...gusts)<.15&&Math.max(...gusts)>.85)
  assert.ok(weather.air.length()<weather.wind.length()*.5)
  player.eye.y=120
  run(arena,weather,.1)
  assert.ok(Math.abs(weather.air.length()-weather.wind.length())<.01)
  assert.ok(gustAt(10)!==gustAt(20))
})
test('Flashes are soft, single pulses with at least two and a half seconds between',()=>{
  let peak=0,last=0,turns=0,rising=true
  for(let t=0;t<3;t+=STEP){
    const v=lightAt(t)
    assert.ok(Math.abs(v-last)<.75,'softened at '+t)
    if(rising&&v<last){rising=false;turns++}
    if(!rising&&v>last+1e-9){rising=true;turns++}
    peak=Math.max(peak,v)
    last=v
  }
  assert.ok(peak>.9&&peak<=1&&turns===1&&last===0,'one peak, then dark')
  const arena=city('storm'),weather=createWeather(arena,walker()),starts=[]
  let lit=0
  run(arena,weather,900,(w,t)=>{if(w.flash>0&&!lit)starts.push(t);lit=w.flash})
  assert.ok(starts.length>60,starts.length+' flashes in a quarter of an hour')
  assert.ok(starts.every((t,i)=>!i||t-starts[i-1]>=GAP-STEP*2))
})
test('The thunder is as late as its way is long',()=>{
  const arena=city('storm'),player=walker(),weather=createWeather(arena,player)
  arena.city.towers.push(tall(0,-300,8),tall(56,-420,6))
  run(arena,weather,300)
  const flashes=arena.heard.filter(a=>a.kind==='lightning'),thunder=arena.heard.filter(a=>a.kind==='thunder')
  assert.ok(flashes.length>8&&thunder.length>=flashes.length)
  for(const flash of flashes){
    const wait=Math.hypot(flash.p.x,flash.p.z)/343
    assert.ok(thunder.some(a=>Math.abs(a.at-flash.at-wait)<.05),'no thunder after '+wait+' s')
  }
})
const tall=(x,z,levels)=>makeTower(x,z,3,3,levels,0,seeded(5+levels),levels)

test('A bolt finds the highest thing near the place, never the player',()=>{
  const low=tall(20,-200,5),high=tall(40,-215,14),mast={x:-30,z:-190,top:96}
  const arena=city('storm',{city:{towers:[low,high]}}),never=()=>1
  assert.ok(highest(arena,20,-200,never).tower===high)
  assert.ok(highest(arena,400,-200,never)?.tower===undefined)
  arena.structures={list:[mast]}
  assert.ok(highest(arena,-20,-195,never).structure===mast)
  const top=tip(high)
  assert.ok(top.y>=high.top&&Math.abs(top.x-high.x)<high.w/2)
  // On the roof that would be the aim of every bolt around here.
  const player=walker(vec(high.x,high.top+2,high.z)),strikes=new Strikes(arena,player)
  arena.structures=null
  for(let i=0;i<60;i++){
    strikes.discharge()
    if(!strikes.bolt.struck)continue
    assert.ok(Math.hypot(strikes.bolt.to.x-high.x,strikes.bolt.to.z-high.z)>28,'the bolt came down beside the player')
  }
})
