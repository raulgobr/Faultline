import test from 'node:test'
import assert from 'node:assert/strict'
import {quat,vec} from '../src/game/common.js'
import {buildUnit} from '../src/game/fleet.js'
import {Effects} from '../src/game/effects.js'
import {FleetView,TRAIL} from '../src/game/fleet-view.js'
import {ferryOver} from '../src/game/landing-craft.js'
import {harborSlips,passable} from '../src/game/slipway.js'
import {MARKS} from '../src/game/boat-handling.js'
import {berths} from '../src/game/vessels.js'
import {CUTTER,FERRY,FREIGHTER,MOTORBOAT,harbour,moveTo,speedOf} from './helpers/harbour.js'

const points=view=>Array.from({length:view.trailArea[3]},(_,i)=>[...view.trail.subarray(i*4,i*4+4)])

test('the wake lies where the boat has been and not behind its heading',t=>{
  const {arena,run,board}=harbour(t),boat=board(MOTORBOAT),view=new FleetView(),been=[]
  moveTo(boat,-330,290,Math.PI*.5)
  run(9,'W ShiftLeft D',()=>{
    been.push([boat.p.x-Math.cos(boat.yaw)*boat.s.x*.5,boat.p.z+Math.sin(boat.yaw)*boat.s.x*.5])
  })
  const list=points(view.update(arena))
  assert.ok(list.length>10&&list.length<=TRAIL,list.length+' points')
  const cos=Math.cos(boat.yaw),sin=Math.sin(boat.yaw)
  let aside=0
  for(const [x,z] of list.slice(1)){
    assert.ok(been.some(([a,b])=>Math.hypot(a-x,b-z)<.5),'a point off the track')
    aside=Math.max(aside,Math.abs((x-boat.p.x)*sin+(z-boat.p.z)*cos))
  }
  // A straight wake would lie on the keel line. This one bends away from it.
  assert.ok(aside>18,'only '+aside+' m aside')
  // Metres from the bow only grow, and everything lies in the circle that the
  // shader asks about first.
  const [x,z,r]=view.trailArea
  assert.ok(list.every((p,i)=>!i||p[3]>=list[i-1][3]))
  assert.ok(list.every(p=>Math.hypot(p[0]-x,p[1]-z)<r))
  // The straight wake of the same boat is off.
  assert.equal(view.strength[MOTORBOAT],0)
  assert.ok(view.strength[FERRY]>.5)
})

test('the wake dies behind a boat that has stopped, and turns with one that goes astern',t=>{
  const {arena,run,board}=harbour(t),boat=board(CUTTER),view=new FleetView()
  moveTo(boat,-380,120,-Math.PI/2)
  run(8,'W ShiftLeft')
  assert.ok(points(view.update(arena)).slice(0,5).every(p=>p[2]>.5))
  boat.helm.power=0
  moveTo(boat,boat.p.x,boat.p.z,boat.yaw)
  run(2)
  assert.ok(view.update(arena).trailArea[3]>4,'gone at once')
  run(24)
  assert.equal(view.update(arena).trailArea[3],0)
  run(7,'S ShiftLeft')
  const [first]=points(view.update(arena)),back=vec(-boat.s.x*.5).applyQuaternion(boat.q).add(boat.p)
  assert.equal(boat.helm.heading,-1)
  assert.ok(Math.hypot(first[0]-back.x,first[1]-back.z)<.3)
})

test('a track holds a fixed number of places and is not laid without a boat',t=>{
  const {arena,run,board}=harbour(t),view=new FleetView()
  run(1)
  assert.equal(view.update(arena).trailArea[3],0)
  const boat=board(MOTORBOAT),{track}=boat.helm
  moveTo(boat,-330,60,-Math.PI*.5)
  run(16,'W ShiftLeft')
  assert.ok(boat.helm.track===track&&track.length===MARKS*4)
  assert.equal(boat.helm.marks,MARKS)
})

test('a fast boat throws spray, a slow one and a ship at rest do not',t=>{
  const {arena,player,run,board}=harbour(t),boat=board(MOTORBOAT)
  const count=seconds=>{
    const fx=new Effects()
    let n=0
    run(seconds,'',()=>{
      fx.eye.copy(player.eye)
      const before=fx.sprites.length
      fx.step(1/60,arena)
      n+=Math.max(0,fx.sprites.length-before)
    })
    return n+fx.shards.live(fx.time)
  }
  assert.equal(count(.5),0)
  moveTo(boat,-330,60,-Math.PI*.5,18)
  assert.ok(count(.5)>40)
  moveTo(boat,-330,60,-Math.PI*.5,2)
  boat.helm.run=2
  run(2)
  assert.equal(count(.5),0)
})

test('a landing craft can be rammed, and both pay for it',t=>{
  const {arena,run,board}=harbour(t),ship=board(FREIGHTER),tank=buildUnit('tank')
  moveTo(ship,-360,-300,0)
  // Without a star the craft would turn round with its tank.
  arena.response={player:arena.trafficGrid.player,level:2,units:[],step(){}}
  assert.ok(ferryOver(arena,Object.assign(tank,{hp:100,p:vec(),q:quat()}),vec(0,0,150)))
  const [craft]=arena.landings
  run(4)
  // Close to its bow, across its way, from the west. In the east stands the bridge to
  // the airport: there the ship lay in its deck and had to break its way out first.
  const ahead=vec(Math.cos(craft.yaw),0,-Math.sin(craft.yaw)),aside=vec(-Math.abs(ahead.z),0,ahead.x)
  const from=craft.p.clone().addScaledVector(aside,75).addScaledVector(ahead,38)
  moveTo(ship,from.x,from.z,Math.atan2(aside.z,-aside.x),8)
  const before=ship.hp
  let slowest=Infinity
  run(9,'W ShiftLeft',()=>{
    if(craft.hp<craft.maxHp)return false
    slowest=Math.min(slowest,speedOf(ship))
  })
  assert.ok(craft.hp<craft.maxHp,'the landing craft got away')
  assert.ok(slowest>6.5,`open water holds the ship back to ${slowest} m/s`)
  assert.ok(ship.hp<before,'the ship did not feel it')
})

test('a ship at the quay keeps landing craft away from its slip',t=>{
  const {arena,board}=harbour(t),open=x=>passable(arena,harborSlips.find(a=>a.x===x&&a.dz===-1))
  arena.trafficGrid.player.eye.set(0,120,0)
  const slip=harborSlips.find(a=>a.dz===-1&&a.x>-150&&a.x<-80)
  assert.ok(Math.abs(slip.x-berths[0].x)<20)
  assert.ok(!open(slip.x),'the container ship lies there')
  const ship=board(FREIGHTER)
  moveTo(ship,-380,150,0)
  arena.trafficGrid.player.eye.set(0,120,0)
  assert.ok(open(slip.x),'the ship has left')
})
