import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {createHangar} from '../src/game/hangar.js'
import {stockGarage} from '../src/game/garage.js'
import {alight,board,drive,nearest} from '../src/game/pilot.js'
import {vec} from '../src/game/common.js'
import {arrival} from '../src/map-places.js'

await Physics.ready()

// Fort Calder with everything that waits there for the player, and nobody on the roads.
function base(t,areas=['fort']){
  const arena=new Arena('free',()=>{},false,{areas}),player=new Player(),keys=new Set()
  t.after(()=>arena.dispose())
  arena.response=new Response(arena,player)
  for(const car of [...arena.cars])arena.remove(car)
  stockGarage(arena)
  arena.hangar=createHangar(arena,player)
  arena.systems=[arena.hangar]
  const input={held:k=>keys.has(k),stickX:0,stickY:0,consumeFire:()=>false}
  return {arena,player,keys,
    at:({x,z})=>arena.garage.find(a=>Math.hypot(a.p.x-x,a.p.z-z)<1.5)?.obj,
    // On foot at the side of a vehicle.
    beside(u,side=1){
      player.eye.set(side*(u.s.x*.5+1.1),.4,0).applyQuaternion(u.q).add(u.p)
      player.flying=false
      arena.time+=1
    },
    step(seconds){
      for(let i=Math.round(seconds/dt);i>0;i--)arena.step(dt,player.craft?drive(arena,player,input,dt):{origin:player.eye,dir:player.dir})
    }}
}
const upright=u=>vec(0,1,0).applyQuaternion(u.q).y>.995

test('all military vehicles of the fort stand free where they were parked, and can be taken',t=>{
  const run=base(t,true),{arena,player}=run,plan=arena.city.parked.filter(a=>a.area==='fort'&&a.kind!=='patrol')
  assert.equal(plan.length,26)
  const posted=list=>list.filter(a=>a.kind==='patrol').length
  assert.ok(posted(arena.garage)>=5&&posted(arena.garage)===posted(arena.city.parked),'civil police cars are still posted')
  run.step(2)
  for(const stand of plan){
    const u=run.at(stand),name=`${stand.kind} at ${stand.x}, ${stand.z}`
    assert.ok(u&&u.kind===(stand.kind==='jet'?'fighter':stand.kind),name+' is missing')
    assert.ok(Math.hypot(u.p.x-stand.x,u.p.z-stand.z)<.3,name+' was pushed away')
    assert.ok(upright(u)&&u.hp===u.maxHp,name+' is damaged')
    assert.ok(!arena.active.has(u)||u.body.isSleeping()||u.body.linvel().y**2<.01,name+' does not rest')
    run.beside(u)
    assert.ok(nearest(arena,player)?.obj===u,name+' is not offered')
    const ride=arena.garage.find(a=>a.obj===u),{x,z}=u.p
    const at=arrival({arena,x,z,mode:'street',selected:{ride,x,z}})
    assert.ok(at?.mode==='street',name+' has no room to stand')
    player.eye.copy(at.p)
    arena.time+=1
    assert.ok(nearest(arena,player)?.obj===u,name+' cannot be reached from its map marker')
  }
})

test('a tank leaves the line, a truck its net, and what is lost comes back unseen',t=>{
  // The only road to the fort comes through the docks.
  const run=base(t,['docks','fort']),{arena,player,keys}=run,plan=arena.city.parked,find=(kind,z)=>plan.find(a=>a.kind===kind&&a.z===z)
  for(const [stand,least] of [[find('tank',-434),8],[find('truck',-389),8]]){
    const u=run.at(stand)
    run.beside(u)
    assert.ok(board(arena,player)&&player.craft.obj===u,stand.kind+' cannot be entered')
    player.yaw=stand.yaw
    player.orient()
    keys.add('KeyW')
    run.step(4)
    keys.clear()
    const way=Math.hypot(u.p.x-stand.x,u.p.z-stand.z)
    assert.ok(way>least,`${stand.kind} came only ${way.toFixed(1)} m far`)
    alight(arena,player)
  }
  const lost=find('apc',-434),wreck=run.at(lost)
  arena.response.damage(wreck,wreck.p.clone(),1e4)
  assert.ok(wreck.wrecked)
  // The garage notes the loss. Then the player is far away and looks elsewhere.
  run.step(1)
  player.eye.set(0,30,96)
  player.yaw=Math.PI
  player.orient()
  arena.time+=120
  run.step(1.2)
  const fresh=run.at(lost)
  const {asked}=arena.depot.stands.find(s=>s.x===lost.x&&s.z===lost.z)
  assert.ok(fresh&&fresh!==wreck&&upright(fresh),'the carrier is not replaced: '+(asked?'no road leads there':'its place is not free'))
})
