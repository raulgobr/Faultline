import {test} from 'node:test'
import assert from 'node:assert/strict'
import {quat,UP,vec} from '../src/game/common.js'
import {createBridge} from '../src/game/bridge-model.js'
import {roads} from '../src/game/harbor.js'
import {buildUnit} from '../src/game/fleet.js'
import {arrive,driveUnit} from '../src/game/dispatch.js'

const dt=1/60,TARGET=vec(-60,1.67,-30)
const make=(kind,order)=>({...buildUnit(kind),military:true,hp:100,order})
// Only the western road leads into this city.
const scene=()=>({objects:[],cars:[],time:0,ruins:[],bridges:[createBridge(1,roads[1])]})
function send(arena,kind,order=0){
  const u=make(kind,order)
  assert.ok(arrive(arena,u,TARGET,order),`a way for the ${kind}`)
  arena.objects.push(u)
  return u
}
function drive(arena,units,seconds,each){
  for(let i=0;i<seconds/dt;i++){
    arena.time+=dt
    for(const u of units)driveUnit(arena,u,dt)
    each?.(arena.time)
  }
}
test('a carrier and two trucks stay together from the gate to the last street',()=>{
  const arena=scene(),units=[]
  for(const kind of ['apc','truck','truck']){
    units.push(send(arena,kind,units.length))
    drive(arena,units,1.1)
  }
  let widest=0,tightest=99
  drive(arena,units,34,()=>{
    for(let i=1;i<units.length;i++){
      const [a,b]=[units[i-1],units[i]]
      if(!a.route||a.route.travel<60||a.route.travel>a.route.lead||b.route.travel<40)continue
      const gap=a.p.distanceTo(b.p)-(a.s.z+b.s.z)*.5
      widest=Math.max(widest,gap)
      tightest=Math.min(tightest,gap)
    }
  })
  assert.ok(widest<75&&tightest>3,`${tightest.toFixed(1)} to ${widest.toFixed(1)} m`)
  assert.ok(units.every(u=>Math.abs(u.p.x)<236&&u.p.distanceTo(TARGET)<200))
})

test('a truck brakes while people jump off its bed and drives on after that',()=>{
  const arena=scene(),truck=send(arena,'truck')
  drive(arena,[truck],3)
  assert.ok(truck.speed>8)
  truck.holdUntil=arena.time+6
  drive(arena,[truck],5)
  const {x}=truck.p
  assert.ok(truck.speed<.05)
  drive(arena,[truck],4)
  assert.ok(truck.speed>4&&Math.abs(truck.p.x-x)>4)
})
