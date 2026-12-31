import test from 'node:test'
import assert from 'node:assert/strict'
import {Flood} from '../src/game/flood.js'
import {emptyCity} from './helpers/disaster-city.js'
import {listen} from './helpers/sound-ear.js'

// The disasters themselves under the mixer of the game: whatever is called
// differently there falls silent here.
function struck(t){
  const city=emptyCity(),{arena,player}=city,events=[]
  arena.response={units:[],shots:[],player}
  arena.emit=(name,p,size,dir,obj)=>events.push({name,p,size,dir,obj})
  const ear=listen(t,{arena,player,events})
  return {...city,...ear,run:(seconds,each)=>city.run(seconds,()=>{ear.tick();return each?.()})}
}

test('the earthquake of the city rumbles until it is over, and its aftershocks are weaker',t=>{
  const {disasters,heard,run,level}=struck(t)
  assert.ok(disasters.start('quake'))
  let most=0,weak=0
  run(40,()=>{most=Math.max(most,level('quake'));return !disasters.active})
  assert.ok(heard.has('quakeStart')&&most>.4&&!heard.has('aftershock'))
  run(9)
  assert.ok(heard.has('quakeEnd')&&!level('quake')&&!level('quake rattle'))
  run(90,()=>{weak=Math.max(weak,level('quake'))})
  assert.ok(heard.has('aftershock')&&weak>.05&&weak<most*.75)
})
test('the tornado of the city roars from where it is, loudest when it passes, and leaves silence',t=>{
  const {disasters,heard,player,run,level,pan}=struck(t)
  assert.ok(disasters.start('tornado'))
  const {active}=disasters,{eye}=player,seen=[]
  run(120,()=>{
    const side=active.p.x-eye.x,far=Math.hypot(side,active.p.z-eye.z)
    if(active.power>.9)seen.push({far,level:level('tornado wall'),right:Math.abs(side)<.5*far||pan('tornado')*side>0})
    return !disasters.active
  })
  const near=seen.reduce((a,b)=>b.far<a.far?b:a),away=seen.reduce((a,b)=>b.far>a.far?b:a)
  assert.ok(near.level>away.level*1.5&&near.level>.2)
  assert.ok(seen.filter(m=>m.right).length>seen.length*.95)
  assert.ok(!disasters.active&&heard.has('tornadoStart'))
  run(9)
  assert.ok(heard.has('tornadoEnd')&&!level('tornado')&&!level('tornado wall'))
})
test('the flood of the city: a siren, a front that roars nearer, water in the street, then nothing',t=>{
  const {arena,player,heard,run,level}=struck(t),flood=arena.flood=new Flood(arena,player)
  assert.ok(flood.start({from:'south'}))
  const step=()=>{flood.step(1/60);player.eye.y=1.7+Math.max(0,flood.depthAt(0,0))}
  run(3,step)
  assert.ok(heard.has('floodWarning'))
  const early=level('flood front')
  run(90,()=>{step();return flood.front<25})
  assert.ok(heard.has('floodWave')&&level('flood front')>.3&&level('flood front')>early*3)
  run(6,step)
  assert.ok(level('flood')>.1)
  run(240,()=>{step();return !flood.active})
  assert.ok(!flood.active)
  run(12,step)
  for(const name of ['flood','flood rush','flood front','flood crest'])assert.ok(!level(name),name)
})
