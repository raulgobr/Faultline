import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setFlagsFromString} from 'node:v8'
import {runInNewContext} from 'node:vm'
import {vec,quat} from '../src/game/common.js'
import {driveUnit,releaseDispatch} from '../src/game/dispatch.js'
import {sideDriving,sideTraffic} from '../src/game/quay-traffic.js'
import {Way} from '../src/game/route-legs.js'
import {shove} from '../src/game/shove.js'

setFlagsFromString('--expose_gc')
const collect=runInNewContext('gc')
const dt=1/60
const car=(x,z)=>({kind:'car',vehicle:true,active:true,mass:1,p:vec(x,1,z),q:quat(),s:vec(2,2,4),
  colliders:[],body:{linvel:()=>vec(),setNextKinematicTranslation(){},setNextKinematicRotation(){}}})

// A wreck in the middle, heavy cars on both sides. A unit looks for a way
// past, then pushes a car while another one stands further ahead.
function blocked(){
  const way=new Way(0,0,0,1)
  way.ahead(100)
  const route={legs:way.legs,lead:100,length:100,travel:0,target:vec(0,0,100),decks:[],half:2,width:1,
    waiting:0,cooldown:0,cruise:10,haste:20,brake:6,accel:3,grip:5}
  const unit={route,p:vec(0,1,0),q:quat(),v:vec(),s:vec(2,2,4),speed:10,mass:4}
  const left=car(-3.3,20),right=car(3.3,20)
  left.mass=right.mass=10
  const arena={time:1,objects:[car(0,20),left,right],physics:{scene:{}}}
  driveUnit(arena,unit,dt)
  assert.ok(route.cooldown>0&&!route.bypass,'there is no way round')
  const bumper=car(0,4),other=car(0,10)
  route.shove=20
  const push=shove(arena,unit,route,[{a:bumper},{a:other}],{fx:0,fz:1},dt)
  assert.ok(push.car?.a===bumper&&push.others[0]?.a===other)
  releaseDispatch(arena)
  return {left,right,bumper,other}
}

function convoy(){
  const bridge={k:1,origin:vec(0,0,56),surfaceAt:()=>0},cars=[]
  sideTraffic({bridges:[bridge]},cars,(axis,i,x,sign,speed)=>{
    const c=Object.assign(car(x,0),{axis,sign,speed,active:false})
    cars.push(c)
    return c
  })
  assert.ok(!sideDriving(cars[0],dt,0))
  return {bridge,lead:cars[1]}
}

test('the last search for a way through traffic leaves no car or bridge behind after a restart',async()=>{
  const refs=Object.entries({...blocked(),...convoy()}).map(([name,value])=>[name,new WeakRef(value)])
  for(let i=0;i<4;i++){
    await new Promise(setImmediate)
    collect()
  }
  assert.deepEqual(refs.filter(([,ref])=>ref.deref()).map(([name])=>name),[])
})
