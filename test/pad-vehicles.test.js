import {test} from 'node:test'
import assert from 'node:assert/strict'
import {A,B,LB,LS,LT,RT,X} from '../src/game/gamepad.js'
import {stepSize} from '../src/game/physics.js'
import {drive,look} from '../src/game/pilot.js'
import {headingOf} from '../src/game/pilot-tools.js'
import {pressSystems} from '../src/game/systems.js'
import {vec} from '../src/game/common.js'
import {flightRun} from './helpers/flight.js'
import {MOTORBOAT,harbour,moveTo,speedOf} from './helpers/harbour.js'
import {tankRun} from './helpers/tank.js'
import {atTheWheel,town} from './helpers/wheels.js'
import {page} from './helpers/pad.js'

// Somebody with a gamepad in the city of another helper, in the order of loop() in
// main.js: first the pad, then the view, then the vehicle.
function hands(t,{arena,player}){
  const ui={notify(){}},audio={play(){}}
  const pad=page(t,{action:key=>pressSystems(arena,key,player,ui,audio)||player.action(key,arena,ui,audio)})
  Object.defineProperties(pad.world,{seated:{get:()=>!!player.craft},winged:{get:()=>!!player.craft?.wings}})
  const {input,stick}=pad,[buttons]=pad.pads
  const go=(seconds,each)=>{
    for(let i=Math.max(1,Math.round(seconds/stepSize));i>0;i--){
      pad.play()
      player.look(stepSize,input,{sensitivity:1})
      if(!player.craft)player.move(stepSize,input,arena)
      arena.step(stepSize,player.craft?drive(arena,player,input,stepSize):{origin:player.eye,dir:player.dir,weapon:0,fire:false,rate:1})
      if(player.craft)look(arena,player,player.view({fov:72,quality:'high'}),stepSize)
      each?.()
    }
  }
  const hold=(button,seconds=0)=>{
    buttons.set(button)
    go(seconds)
    buttons.set(button,0)
    go(0)
  }
  return {go,hold,stick}
}

test('A car: the left stick is throttle, wheel and brake, A the handbrake, X gets out and in',t=>{
  const world=town(t),car=atTheWheel(world,'car',{z:200}),{player}=world,{go,hold,stick}=hands(t,world)
  stick('left',0,-1)
  go(4)
  // As much as with the key W, see wheels.test.js.
  assert.ok(player.craft.speed>16&&player.craft.speed<26,'full throttle: '+player.craft.speed)
  const before=headingOf(car.q)
  stick('left',.6,-.4)
  go(.7)
  assert.ok(headingOf(car.q)<before-.08,'to the right')
  stick('left',0,1)
  go(.4)
  assert.ok(car.braking)
  stick('left',0,0)
  hold(A,4)
  assert.ok(Math.abs(player.craft.speed)<1,'it stands: '+player.craft.speed)
  hold(X)
  assert.ok(!player.craft)
  go(.5)
  hold(X)
  assert.ok(player.craft)
})

test('A tank: X gets in, it turns on the spot, RT fires the gun and LT the machine gun',t=>{
  const run=tankRun(t),{tank,player}=run,{go,hold,stick}=hands(t,run)
  run.beside()
  run.face(0)
  hold(X)
  assert.ok(player.craft?.obj===tank)
  go(.3)
  const before=headingOf(tank.q)
  stick('left',1,0)
  go(1.2)
  assert.ok(headingOf(tank.q)<before-.2,'to the right')
  stick('left',0,-1)
  go(2)
  assert.ok(player.craft.speed>3,'and drives: '+player.craft.speed)
  stick('left',0,0)
  go(1)
  hold(RT)
  go(3)
  assert.equal(run.seen('tankShot').length,1,'one pull, one shell')
  hold(LT,.5)
  assert.ok(run.seen('rifle').length>2)
})

test('A boat: the stick steers, one press of it gives full speed, A sounds the horn',t=>{
  const run=harbour(t),{player,cues}=run,boat=run.board(MOTORBOAT),{go,hold,stick}=hands(t,run)
  assert.ok(player.craft?.obj===boat)
  moveTo(boat,-380,200,0)
  stick('left',0,-1)
  go(5)
  const cruise=speedOf(boat)
  assert.ok(cruise>3,'under way: '+cruise)
  hold(LS)
  go(4)
  assert.ok(speedOf(boat)>cruise*1.15,'full speed: '+speedOf(boat))
  const before=boat.yaw
  stick('left',.7,-.7)
  go(2.5)
  assert.ok(boat.yaw<before-.2,'to starboard')
  hold(A)
  assert.equal(cues.filter(c=>c.kind==='horn').length,1)
})

test('The helicopter: A rises, B sinks, the stick flies where the view looks, both guns and the flares',t=>{
  const run=flightRun(t),{player,hangar}=run,u=run.find('helicopter',[28,100.6]),craft=run.launch(u,vec(0,200,300),0)
  const {go,hold,stick}=hands(t,run),[rockets,gun]=craft.weapons
  hold(A,2)
  assert.ok(u.p.y>206,'A climbs: '+u.p.y)
  stick('left',0,-1)
  go(6.5)
  // The cruise that the key W gives, see fly-rotor.test.js.
  const cruise=-craft.v.z
  assert.ok(Math.abs(cruise-45)<6,'the left stick flies: '+cruise)
  hold(LS)
  go(3)
  assert.ok(-craft.v.z>cruise+8,'pressed once it hurries: '+-craft.v.z)
  hold(LS)
  stick('right',.8,0)
  go(.8)
  stick('right',0,0)
  assert.ok(player.yaw<-.4,'the right stick looks: '+player.yaw)
  go(3)
  assert.ok(craft.v.x>12,'and it follows: '+craft.v.x)
  stick('left',0,0)
  go(2)
  hold(RT)
  assert.ok(hangar.shots.length===2&&rockets.left===6,'rockets')
  hold(LT,.4)
  assert.ok(gun.heat>0,'the gun under the nose')
  assert.equal(craft.flares.wait,0)
  hold(LB)
  assert.ok(craft.flares.wait>0,'flares')
  const high=u.p.y
  hold(B,2)
  assert.ok(u.p.y<high-6,'B sinks')
})

test('The F-16: the view leads, the stick is the throttle, cannon, bombs and flares',t=>{
  const run=flightRun(t,{parked:[{kind:'jet',x:0,z:215,yaw:0}]}),u=run.find('jet'),craft=run.launch(u,vec(0,190,320),0,120)
  const {go,hold,stick}=hands(t,run),[cannon,bombs]=craft.weapons
  stick('left',0,-1)
  hold(LS)
  go(2)
  assert.ok(u.v.length()>150,'afterburner: '+u.v.length())
  stick('right',.6,-.25)
  go(1.2)
  stick('right',0,0)
  const before=Math.atan2(u.v.x,-u.v.z)
  go(1.5)
  assert.ok(Math.atan2(u.v.x,-u.v.z)>before+.05&&u.v.y>3,'it turns and climbs after the view')
  hold(RT,.3)
  assert.ok(cannon.heat>0,'the cannon')
  hold(LT)
  assert.ok(bombs.left===3&&run.seen('bombDrop').length===1,'one bomb')
  hold(LB)
  assert.ok(craft.flares.wait>0,'flares')
})
