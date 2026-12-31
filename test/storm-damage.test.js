import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Crowd} from '../src/game/crowd.js'
import {Effects} from '../src/game/effects.js'
import {moveSprites} from '../src/game/effects-sprites.js'
import {MAT,SHOT_OUT,vec} from '../src/game/common.js'
import {createWeather} from '../src/game/weather.js'
import {drift} from '../src/game/weather-drift.js'
import {quench} from '../src/game/weather-fire.js'
import {strikeRoof} from '../src/game/weather-damage.js'
import {cellAt,createPower} from '../src/game/power.js'

await Physics.ready()
const STEP=1/60
function city(t,look='storm'){
  const heard=[],arena=new Arena('free',(kind,p,size)=>heard.push({kind,p,size}))
  t.after(()=>arena.dispose())
  arena.look=look
  return {arena,heard}
}

test('Bolts break glass and roofs of the highest houses, for no points and to nobody\'s harm',t=>{
  const {arena,heard}=city(t),eye=vec(3,66,96),player={eye,yaw:0}
  arena.crowd=new Crowd(arena)
  const weather=arena.weather=createWeather(arena,player),people=arena.crowd.people.length
  const step=()=>{arena.time+=STEP;weather.step(STEP)},pauses=[]
  step()
  for(let i=0;i<14;i++){
    // The next one comes only after the pause. The storm sends some of its own.
    let waited=0
    while(!weather.strike(i%2?80:-90,-70-i*9)&&waited<900){step();waited++}
    if(i)pauses.push(waited*STEP)
    assert.equal(weather.strike(20,20),false)
  }
  for(let k=0;k<160;k++)step()
  const {towers}=arena.city,panes=towers.reduce((n,b)=>n+b.rows.reduce((n,r)=>n+r.tiles.reduce((n,t)=>n+t.parts.filter(a=>a.mat>=MAT.FACADE&&a.mat<MAT.ROOF&&a.glassEdge===SHOT_OUT).length,0),0),0)
  const holes=towers.reduce((n,b)=>n+b.rows.reduce((n,r)=>n+r.tiles.filter(t=>!t.alive).length,0),0)
  const bolts=heard.filter(a=>a.kind==='lightning')
  assert.ok(pauses.every(s=>s>2.45&&s<10),'pauses of '+pauses.map(s=>s.toFixed(1)))
  assert.ok(bolts.length>=14&&bolts.every(a=>a.p.distanceTo(eye)>28))
  assert.ok(panes>3,panes+' windows')
  assert.ok(holes>0&&holes<=bolts.length,holes+' bays for '+bolts.length+' bolts')
  assert.equal(arena.score.total,0)
  assert.equal(arena.unpaid,undefined)
  assert.ok(Object.values(arena.score.fatalities).every(n=>!n))
  assert.ok(arena.crowd.people.length>=people)
  assert.ok(arena.falling.length===0,'no tower comes down from a bolt')
})
test('A bolt darkens one block for less than a minute, not the quarter for good',t=>{
  const {arena}=city(t),tower=arena.city.towers[0],{x,z}=tower,power=arena.power=createPower(arena)
  strikeRoof(arena,{tower,p:vec(x,tower.top,z)},()=>0)
  assert.equal(power.outages.length,1)
  assert.deepEqual([...power.outages[0].cells],[cellAt(x,z)])
  assert.ok(!power.lit(x,z))
  arena.time+=60
  power.step(STEP)
  assert.ok(power.lit(x,z)&&!power.outages.length)
})
test('Rain puts out what burns in the open, not what burns under a roof',t=>{
  const {arena}=city(t),b=arena.city.towers[0]
  arena.weather=createWeather(arena,null)
  arena.weather.step(STEP)
  assert.ok(arena.weather.rain>.7)
  const open={p:vec(0,.3,28)},roofed={p:vec(b.x+b.dx*.2,b.base+4.6,b.z+b.dz*.2)}
  assert.ok(quench(open,arena)>2.5)
  assert.equal(quench(roofed,arena),1)
  arena.weather.rain=0
  assert.equal(quench(open,arena),1)
})
test('The storm moves aircraft and light debris, and wakes nothing',()=>{
  const pushes=[],body={applyImpulse:(v,wake)=>pushes.push([v.x,v.z,wake])}
  const chip=(more={})=>({mass:.02,body,beforeV:vec(0,-6,0),...more})
  const units=[{kind:'helicopter',hp:50,v:vec()},{kind:'patrol',hp:50,v:vec()},{kind:'helicopter',hp:0,v:vec()}]
  const list=[chip(),chip({mass:3}),chip({resting:true}),chip({beforeV:vec(0,-.1,0)}),chip({vehicle:true})]
  const arena={response:{units},active:new Set(list)},weather={wind:vec(12,0,-3),storm:1}
  for(let i=0;i<6;i++)drift(arena,weather,STEP)
  assert.ok(units[0].v.x>.1&&units[0].v.x<.5&&units[0].v.z<0)
  assert.equal(units[1].v.x+units[2].v.x,0)
  assert.ok(pushes.length>=6&&pushes.every(([x,z,wake])=>x>0&&z<0&&!wake))
  assert.ok(pushes.reduce((sum,[x])=>sum+x,0)/.02<6*STEP*12,'no faster than the wind')
  drift({response:null,active:null},weather,STEP)
})
test('Smoke bends with the storm and drifts as ever without one',()=>{
  const way=storm=>{
    const fx=new Effects(),arena={wells:[],revision:0}
    if(storm)arena.weather={storm:1,rain:0,wind:vec(14,0,-4)}
    fx.sprites.length=0
    fx.puff(vec(0,40,0),vec(),2,4,0x888888,40,.5)
    const [a]=fx.sprites
    a.seed=0
    return {fx,arena,a}
  }
  const calm=way(false),gale=way(true)
  for(const {fx,arena} of [calm,gale])for(let i=0;i<60;i++){fx.time+=STEP;moveSprites(fx,STEP,arena)}
  assert.ok(gale.a.p.x>calm.a.p.x*1.8&&calm.a.p.x>.5)
  assert.ok(gale.a.p.z<calm.a.p.z)
})
