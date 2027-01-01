import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {createRamp} from '../src/game/ramp.js'
import {alight,board,drive,look} from '../src/game/pilot.js'
import {vec} from '../src/game/common.js'
import {stand} from './helpers/wheels.js'

await Physics.ready()
const DT=1/60

test('the player gets into the tug and into a fire tender, drives them, and only foam leaves the cannon',()=>{
  const arena=new Arena('free',()=>{},false,{areas:['airport']}),player=new Player(),keys=new Set()
  arena.fx={fires:[]}
  arena.airtraffic={stands:new Map(),planes:[],closed:null}
  player.eye.set(-60,1.7,640)
  arena.viewer=player.eye
  const ramp=arena.ramp=createRamp(arena,player),input={held:k=>keys.has(k),fire:false,consumeFire(){return this.fire},stickX:0,stickY:0}
  let shots=0
  const run=(seconds,...held)=>{
    keys.clear()
    for(const k of held)keys.add(k)
    for(let i=0;i<seconds*60;i++){
      const order=player.craft?drive(arena,player,input,DT):{origin:player.eye,dir:player.dir,weapon:0,fire:false,rate:1}
      if(order.fire)shots++
      arena.step(DT,order)
      ramp.step(DT)
      // One picture for every step: the crosshair goes where the camera looks.
      if(player.craft)look(arena,player,{alpha:1,eye:player.eye.clone(),q:player.q.clone()},DT)
    }
  }
  run(1)
  for(const [kind,far] of [['pushback',5],['crashtender',9]]){
    const unit=ramp.fleet.units.find(u=>u.kind===kind),{car}=unit
    stand(player,car)
    assert.ok(board(arena,player),'nobody gets into the '+kind)
    assert.ok(player.craft.obj===car,'that is another one')
    const from=car.p.clone()
    run(3.5,'KeyW')
    assert.ok(car.p.distanceTo(from)>far,`the ${kind} comes ${car.p.distanceTo(from).toFixed(1)} m far`)
    assert.ok(unit.gone&&ramp.fleet.strays.includes(unit),'the fleet still leads it')
    if(kind==='crashtender'){
      run(3,'Space')
      input.fire=true
      run(3)
      assert.ok(ramp.brigade.jets.length===1,'no foam')
      assert.equal(shots,0,'the gun in the hand fires as well')
      input.fire=false
    }
    run(2.5,'Space')
    assert.ok(alight(arena,player))
  }
  run(.2)
  assert.equal(ramp.brigade.jets.length,0)
  ramp.dispose()
  arena.dispose()
})
