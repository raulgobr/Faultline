import test,{before} from 'node:test'
import assert from 'node:assert/strict'
import {Physics,stepSize} from '../src/game/physics.js'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {breakTile} from '../src/game/structure.js'
import {destination,relocate} from '../src/game/navigation.js'
import {H,UP,vec} from '../src/game/common.js'

before(()=>Physics.ready())

const still={stickX:0,stickY:0,held:()=>false}
// A visitor in a room with a window on this floor.
function visit(t,index,floor){
  const arena=new Arena('free'),b=arena.city.towers[index],player=new Player()
  t.after(()=>arena.dispose())
  const room=floorPlan(b).rooms(floor).find(r=>r.use!=='corridor'&&r.windows.length)
  player.flying=false
  player.eye=vec((room.x0+room.x1)/2,b.base+floor*H+1.7,(room.z0+room.z1)/2)
  arena.trafficGrid.player=player
  const run=(steps,each,input=still)=>{for(let i=0;i<steps;i++){
    player.move(stepSize,input,arena)
    arena.step(stepSize,{origin:player.eye,dir:player.dir,weapon:0,fire:false})
    if(each?.()===false)return
  }}
  return {arena,b,player,run}
}
// Cuts a storey through apart from its last row of bays.
function cut(arena,b,f){
  const row=b.rows[f],gone=row.tiles.filter(t=>t.i<b.nx-1)
  for(const tile of gone)breakTile(row,tile)
  arena.wound(b,gone,vec(b.x-b.w/2,b.base+f*H+2,b.z),'cut')
}

test('a storey that breaks away carries its visitor down and lets him out alive on top',t=>{
  const {arena,b,player,run}=visit(t,26,5),{ride}=arena.indoors
  run(50)
  assert.equal(arena.inside?.floor,5)
  const height=player.eye.y
  cut(arena,b,2)
  let carried=0,fastest=0,low=Infinity
  const last=player.eye.clone()
  run(60*14,()=>{
    if(ride.block){
      carried++
      assert.ok(ride.block.tower===b)
    }
    fastest=Math.max(fastest,last.distanceTo(player.eye)/stepSize)
    last.copy(player.eye)
    low=Math.min(low,player.eye.y-arena.streetHeight(player.eye))
    assert.ok(Number.isFinite(player.eye.x+player.eye.y+player.eye.z))
  })
  assert.ok(carried>60,'carried for '+carried+' steps')
  assert.ok(player.eye.y<height-10,'came down to '+player.eye.y)
  assert.ok(fastest<75,'no leaps, fastest '+fastest)
  assert.ok(low>1.6,'never under the street')
  assert.ok(!ride.holding&&!ride.loose,'free to go')
  const body=player.eye.clone()
  body.y-=.74
  assert.ok(arena.physics.walker.free(body),'nothing sticks in him')
  assert.ok(!arena.physics.ray(player.eye,UP,14,null,true),'open sky')
})

test('whoever has left the building is not taken along',t=>{
  const {arena,b,player,run}=visit(t,26,5),{ride}=arena.indoors
  run(30)
  player.eye.set(b.x,b.base+1.7,b.z+b.d/2+30)
  run(2)
  cut(arena,b,2)
  run(240,()=>assert.ok(!ride.holding))
})

// Under way in a storey that has broken away.
function falling(t){
  const all=visit(t,26,5),{arena,b,run}=all,{ride}=arena.indoors
  run(50)
  cut(arena,b,2)
  run(240,()=>!ride.block)
  run(3)
  assert.ok(ride.block&&ride.loose,'the building has him')
  return {...all,ride}
}
const free=(arena,ride)=>!ride.holding&&!ride.loose&&!ride.cargo.length&&!arena.inside

test('the way back to the plaza ends the ride',t=>{
  const {arena,player,run,ride}=falling(t)
  assert.ok(player.respawn(arena))
  const there=player.eye.clone()
  run(1)
  assert.ok(free(arena,ride))
  run(60)
  assert.ok(player.eye.distanceTo(there)<.5,'he stays there')
})

test('a jump on the map ends the ride, and he stands in the street',t=>{
  const {arena,player,run,ride}=falling(t)
  const target=destination(arena,3,96,'street')
  assert.ok(relocate(arena,player,target))
  run(60)
  assert.ok(free(arena,ride))
  assert.ok(!player.flying&&player.grounded&&player.eye.distanceTo(target.p)<.5)
})

test('he can fly out of a building that is coming down with him',t=>{
  const {arena,player,run,ride}=falling(t),{y}=player.eye
  player.action('Space',arena,{notify(){}},{play(){}})
  let halts=0
  const last=player.eye.clone()
  run(150,i=>{
    halts+=Number(ride.holding||player.eye.distanceTo(last)<.01)
    last.copy(player.eye)
  },{...still,held:k=>k==='Space'})
  assert.ok(player.eye.y>y+25,'rose from '+y+' to '+player.eye.y)
  assert.ok(halts<2,'without a halt: '+halts)
  assert.ok(free(arena,ride))
})

test('neither a flyer nor a driver is carried',t=>{
  const {arena,b,player,run}=visit(t,26,5),{ride}=arena.indoors
  run(50)
  player.flying=true
  const {x,y,z}=player.eye
  cut(arena,b,2)
  let through=false
  run(300,()=>{
    through||=ride.loose
    assert.ok(!ride.block)
  })
  assert.ok(through,'the storey went past him')
  assert.ok(Math.hypot(player.eye.x-x,player.eye.y-y,player.eye.z-z)<3,'he hovers where he was')
  assert.ok(!ride.holding&&!ride.loose)
  // A vehicle that he enters on the way down is his own again.
  ride.block=arena.falling[0]??{layers:[]}
  ride.climbing=ride.loose=true
  player.craft={obj:{}}
  arena.indoors.step(stepSize)
  assert.ok(!ride.holding&&!ride.loose)
  player.craft=null
})
