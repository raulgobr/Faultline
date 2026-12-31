import test from 'node:test'
import assert from 'node:assert/strict'
import {flightRun} from './helpers/flight.js'
import {listen} from './helpers/sound-ear.js'
import {vec} from '../src/game/common.js'

// The aircraft of the hangar itself under the mixer of the game: whatever is
// called differently there falls silent here.
function cockpit(t,options){
  const run=flightRun(t,options),ear=listen(t,run)
  return {...run,...ear,fly:seconds=>run.step(seconds,ear.tick)}
}

test('the helicopter of the hangar starts, slaps on its way up, limps on three blades and is silent without any',t=>{
  const s=cockpit(t),{heard,level,fly}=s,craft=s.sit(s.find('helicopter',[28,100.6]))
  fly(.4)
  const first=level('wing rotor')
  fly(3)
  assert.ok(heard.has('rotorStart')&&level('wing rotor')>.3&&level('wing rotor')>first*4)
  assert.ok(!level('own engine')&&!level('wing roar'))
  const idle=level('wing chop')
  s.hold('Space')
  fly(2)
  assert.ok(level('wing chop')>idle*1.3&&level('wing horn')<.01)
  s.hold()
  craft.flight.blades=3
  let low=1,high=0,horn=0
  for(let i=0;i<40;i++){
    fly(1/60)
    low=Math.min(low,level('wing chop'))
    high=Math.max(high,level('wing chop'))
    horn=Math.max(horn,level('wing horn'))
  }
  assert.ok(high>low*3&&horn>.1)
  craft.flight.blades=0
  fly(.6)
  assert.ok(level('wing rotor')<.02&&level('wing chop')<.02&&level('wing turbine')>.05)
})
test('the jet of the hangar: thunder only with the burner, a bang at its limit, then a horn when the wing lets go',t=>{
  const s=cockpit(t,{parked:[{kind:'jet',x:0,z:215,yaw:0}]}),{heard,level,fly}=s
  s.launch(s.find('jet'),vec(0,420,260),0,170)
  fly(2.5)
  const dry=level('wing tear')
  assert.ok(level('wing roar')>.2&&level('wing wheels')<.01&&dry>.03)
  s.hold('ShiftLeft')
  fly(1.2)
  assert.ok(level('wing tear')>dry*2)
  fly(5)
  assert.ok(heard.has('sonicBoom'))
  s.hold('KeyS')
  let horn=0
  for(let i=0;i<60&&horn<.1;i++){
    s.face(0,1.35)
    fly(.2)
    horn=level('wing horn')
  }
  assert.ok(horn>.1)
})
