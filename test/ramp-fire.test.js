import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {createRamp} from '../src/game/ramp.js'
import {vec} from '../src/game/common.js'

await Physics.ready()
const DT=1/60
// The fire brigade alone on the field: a wreck burns somewhere, and nothing else does.
function field(){
  const arena=new Arena('free',()=>{},false,{areas:['airport']}),player={eye:vec(-60,3,640),dir:vec(0,0,-1)}
  arena.fx={fires:[]}
  arena.viewer=player.eye
  arena.airtraffic={stands:new Map(),planes:[],closed:null}
  return {arena,player,ramp:createRamp(arena,player)}
}
const wreck=(arena,x,z)=>{
  const at=vec(x,1.4,z)
  arena.fx.fires.push({p:at,r:3,life:40,obj:null},{p:vec(x+8,1.4,z+4),r:2,life:30,obj:null})
  return at
}
function run(arena,ramp,seconds,until){
  for(let i=0;i<seconds*60;i++){
    arena.time+=DT
    ramp.step(DT)
    arena.fx.fires=arena.fx.fires.filter(f=>f.life>0)
    if(until?.())return i*DT
  }
  return Infinity
}

test('the tenders reach a wreck on both runways, put it out with foam and drive home',()=>{
  for(const [x,z] of [[380,1064],[-700,1344]]){
    const {arena,ramp}=field(),{brigade}=ramp
    run(arena,ramp,2)
    assert.equal(brigade.trucks.length,3,'three tenders stand at the station')
    const at=wreck(arena,x,z)
    ramp.event('planeCrash',at,12,null,null)
    const there=run(arena,ramp,90,()=>brigade.trucks.some(t=>Math.hypot(t.unit.car.p.x-at.x,t.unit.car.p.z-at.z)<42))
    assert.ok(there<75,`nobody has come to ${x},${z}`)
    assert.ok(brigade.calls.length>0,'without a siren')
    const out=run(arena,ramp,60,()=>!arena.fx.fires.length)
    assert.ok(out<45,`it still burns at ${x},${z}`)
    assert.ok(brigade.patches.length>3,'no foam lies on the ground')
    // Nobody drives through the fire or over the others.
    const spots=brigade.trucks.map(t=>t.unit.car.p)
    for(const [i,a] of spots.entries())for(const b of spots.slice(i+1))assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>3.4,'two tenders in one place')
    const home=run(arena,ramp,200,()=>brigade.trucks.every(t=>t.state==='home'))
    assert.ok(home<180,'they never come home')
    for(const t of brigade.trucks)assert.ok(Math.hypot(t.unit.car.p.x-t.home.x,t.unit.car.p.z-t.home.z)<2)
    assert.equal(brigade.calls.length,0,'the siren never ends')
    ramp.dispose()
    arena.dispose?.()
  }
})

test('the player at the wheel of a tender puts a fire out with the cannon, in the city as well',()=>{
  const {arena,player,ramp}=field(),{brigade}=ramp
  run(arena,ramp,2)
  const {unit}=brigade.trucks[0],{car}=unit
  // Taken like any other car: it is awake, and the fleet lets go of it.
  car.active=true
  const craft={obj:car,aim:{p:vec()},siren:false}
  player.craft=craft
  run(arena,ramp,.2)
  assert.ok(unit.gone&&ramp.fleet.strays.includes(unit),'its cannon has vanished from the picture')
  const ahead=vec(0,0,-34).applyQuaternion(car.q).add(car.p),fire={p:ahead.setY(1),r:2,life:12,obj:null}
  arena.fx.fires=[fire]
  craft.aim.p.copy(fire.p)
  const hold=(on,seconds)=>{for(let i=0;i<seconds*60;i++){arena.time+=DT;ramp.drive(craft,{fire:on},DT);ramp.step(DT)}}
  // The other two would help: send them away first.
  for(const t of brigade.trucks.slice(1))t.unit.gone=true
  hold(false,2)
  assert.equal(fire.life,12,'foam without the button')
  hold(true,3)
  assert.ok(fire.life<=0,'the cannon does nothing')
  assert.ok(brigade.jets.length===1,'and nothing is to be seen')
  player.craft=null
  run(arena,ramp,.1)
  assert.equal(brigade.jets.length,0,'the jet goes on without a driver')
  ramp.dispose()
  arena.dispose?.()
})
