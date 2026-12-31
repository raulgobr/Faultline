import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {createBridge} from '../src/game/bridge-model.js'
import {roads} from '../src/game/harbor.js'
import {buildUnit} from '../src/game/fleet.js'
import {arrive,driveUnit} from '../src/game/dispatch.js'
import {convoy,depotOf} from '../src/game/missions-convoy.js'
import {openBridge} from '../src/game/missions-targets.js'

// Only the western road leads into this city, and the response does no more than to call units.
const dt=1/60
function scene(){
  const arena={objects:[],cars:[],time:0,ruins:[],bridges:[createBridge(1,roads[1])]},units=[]
  let order=0
  arena.response={units,level:3,lastKnown:vec(150,1.67,-120),deploy(kind,target){
    const u={...buildUnit(kind),military:true,hp:130,body:{},order:++order}
    if(arrive(arena,u,target,order)===false)return null
    arena.objects.push(u)
    units.push(u)
    return u
  }}
  return {arena,units,goal:convoy(arena,openBridge(arena),'Trucks')}
}
function drive({arena,units,goal},seconds,each){
  for(let i=0;i<seconds/dt&&!goal.failed&&goal.progress<1;i++){
    arena.time+=dt
    for(const u of units)if(u.hp>0)driveUnit(arena,u,dt)
    if(i%6===0)goal.look(.1)
    each?.()
  }
}

test('three trucks between two carriers take the bridge, and one that gets over it loses the mission',()=>{
  const run=scene(),{arena,units,goal}=run
  drive(run,12)
  assert.deepEqual(units.map(u=>u.kind),['apc','truck','truck','truck','apc'])
  assert.ok(units.every((u,i)=>!i||u.p.x<units[i-1].p.x),'one behind the other')
  assert.equal(goal.failed,'')
  const marks=[]
  goal.marks((p,text)=>marks.push(text))
  assert.equal(marks.length,3)
  drive(run,60)
  assert.equal(goal.failed,'A truck got through')
  // The player is somewhere else, the convoy keeps to its errand.
  const depot=depotOf(openBridge(arena)),{target}=units[1].route
  assert.ok(Math.hypot(target.x-depot.x,target.z-depot.z)<30,`to ${target.x},${target.z}`)
})

test('a truck is stopped when it is wrecked, thrown off the road or on its way home',()=>{
  const run=scene(),{arena,units,goal}=run
  drive(run,12)
  const [first,second,third]=units.filter(u=>u.kind==='truck')
  first.hp=0
  second.leaving=true
  goal.look(.1)
  assert.equal(goal.text,'Trucks  2 / 3')
  third.dislodged=true
  goal.look(.1)
  assert.equal(goal.progress,1)
  goal.end()
  assert.ok(units.every(u=>!u.errand&&!u.escort),'who is left belongs to the army again')
  assert.ok(arena.response.units.length===5)
})

test('without the bridge the rest does not come at all',()=>{
  const run=scene(),{arena,units,goal}=run
  drive(run,1.5)
  const before=units.length
  assert.ok(before<5)
  arena.bridges[0].roadOpen=false
  for(const u of units)u.leaving=true
  for(let i=0;i<8;i++){arena.time+=.6;goal.look(.1)}
  assert.equal(units.length,before)
  assert.equal(goal.progress,1)
})
