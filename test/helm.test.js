import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {WATER,WEST} from '../src/game/world.js'
import {boatsAt,courses} from '../src/game/boats.js'
import {QUAY,berths} from '../src/game/vessels.js'
import {look,nearest} from '../src/game/pilot.js'
import {CUTTER,FREIGHTER,LAUNCH,MOTORBOAT,harbour,moveTo,outline,speedOf} from './helpers/harbour.js'

test('the cutter waits at Fort Calder and the civilian vessels at the south quay',t=>{
  const {arena,run}=harbour(t)
  assert.deepEqual(arena.garage.filter(a=>a.kind==='boat').map(a=>a.name),['Container ship','Coast guard cutter','Motor boat'])
  run(9)
  for(const [i,berth] of berths.entries()){
    const boat=arena.boats[courses.length+i]
    assert.ok(boat.moored&&!boat.loose&&boat.afloat,boat.craft)
    assert.ok(Math.hypot(boat.p.x-berth.x,boat.p.z-berth.z)<.01)
    // Clear of the wall, and the body is where the picture is.
    assert.ok(outline(boat).every(([x,z])=>boat.craft==='cutter'?x>WEST.right+1.8:z>QUAY+.2),boat.craft+' touches the wall')
    assert.ok(vec().copy(boat.body.translation()).distanceTo(boat.p)<.05)
    assert.ok(boat.s.x*.5<=berth.half[0]+.6&&boat.s.z*.5<=berth.half[1]+.1)
  }
})

test('the cutter casts off eastward from Fort Calder and turns into open water',t=>{
  const {player,run,board}=harbour(t),boat=board(CUTTER),from=boat.p.clone(),{maxHp}=player.craft
  assert.ok(boat.push.x>0&&boat.push.z===0)
  run(12,'W ShiftLeft A')
  assert.ok(boat.p.distanceTo(from)>45,`only ${boat.p.distanceTo(from).toFixed()} m`)
  // The stern may scrape along the wall as it swings out.
  assert.ok(player.craft.hp>maxHp*.95,`${player.craft.hp.toFixed()} of ${maxHp} left`)
})

test('nobody at the wheel, nothing changes',t=>{
  const {arena,run}=harbour(t)
  run(8)
  const at=boatsAt(arena.time)
  for(let i=0;i<courses.length;i++){
    const {p}=arena.boats[i]
    assert.ok(Math.hypot(p.x-at[i*4],p.z-at[i*4+1])<.02,'boat '+i)
  }
  assert.equal(arena.strays,undefined)
  assert.ok(arena.boats.every(b=>!b.helm&&!b.free&&!b.loose))
})

test('Z takes the wheel of a boat within reach and of no other',t=>{
  const {arena,player,board}=harbour(t),cutter=arena.boats[CUTTER]
  player.eye.set(cutter.p.x-40,2,cutter.p.z)
  let said=''
  player.action('KeyZ',arena,{notify:text=>said=text})
  assert.ok(!player.craft&&said)
  player.eye.set(cutter.p.x-7,2,cutter.p.z)
  arena.time+=1
  assert.equal(nearest(arena,player)?.name,'Coast guard cutter')
  board(CUTTER)
  assert.ok(player.craft?.obj===cutter)
  assert.equal(player.craft.maxHp,player.craft.hp)
  assert.ok(arena.physics.driven===cutter&&!cutter.moored)
  // The ropes stay ashore, and the map stops offering it.
  assert.ok(!cutter.parts.some(a=>a.rope))
  assert.ok(!arena.garage.some(a=>a.obj===cutter))
})

test('a rudder needs way on, and the stern swings out of the turn',t=>{
  const {run,board}=harbour(t),boat=board(LAUNCH)
  moveTo(boat,-380,200,0)
  run(3,'D')
  assert.ok(Math.abs(boat.yaw)<.03,'turned at rest by '+boat.yaw)
  run(6,'W ShiftLeft')
  const before=boat.yaw
  run(2.5,'W ShiftLeft D')
  assert.ok(boat.yaw<before-.2,'D turns to starboard')
  // Sideways speed of bow and stern in the frame of the hull.
  const {helm}=boat,side=x=>helm.slip-helm.turn*x
  assert.ok(side(-boat.s.x*.5)<-.5,'the stern goes to port')
  assert.ok(Math.abs(side(-boat.s.x*.5))>Math.abs(side(boat.s.x*.5)))
  // The hull still slides on the way it had.
  assert.ok(helm.slip<-.2,'slip '+helm.slip)
})

test('a freighter gathers way slowly and needs far longer to stop than a motor boat',t=>{
  const {arena,run,board,player}=harbour(t)
  const measure=(i,x,z)=>{
    const boat=board(i)
    moveTo(boat,x,z,0)
    run(4,'W ShiftLeft')
    const early=boat.helm.run
    boat.v.set(8,0,0)
    const from=boat.p.x
    run(90,'S ShiftLeft',()=>boat.helm.run>.1)
    assert.ok(speedOf(boat)<.3)
    const way=boat.p.x-from
    player.action('KeyZ',arena,{notify(){}})
    return {early,way}
  }
  // The ship needs 300 m of open sea ahead: north of the fort, where it was before, there
  // is land since 0.14. Now it is south of the runways.
  const small=measure(MOTORBOAT,-150,290),large=measure(FREIGHTER,-600,1570)
  assert.ok(small.early>9&&large.early<1.5,`${small.early} ${large.early}`)
  assert.ok(small.way>2&&small.way<30,'motor boat '+small.way)
  assert.ok(large.way>100&&large.way<260,'freighter '+large.way)
})

test('a fast boat leans into its turn and lifts its bow, a ship hardly does',t=>{
  const {run,board}=harbour(t),boat=board(MOTORBOAT)
  moveTo(boat,-380,120,-Math.PI/2)
  run(1,'W ShiftLeft')
  assert.ok(boat.pitch>.05,'bow '+boat.pitch)
  run(3,'W ShiftLeft')
  run(1,'W ShiftLeft D')
  // Turning to starboard: the starboard side goes down, which is a negative list.
  assert.ok(boat.lean<-.12&&boat.lean>-.6,'lean '+boat.lean)
})

test('the camera follows at a distance that fits the ship and stays above the water',t=>{
  const {run,board,player,arena}=harbour(t),far={}
  for(const i of [MOTORBOAT,CUTTER,FREIGHTER]){
    const boat=board(i),view={alpha:1}
    run(2.5)
    player.pitch=.5
    player.orient()
    for(let k=0;k<90;k++){
      Object.assign(view,{eye:player.eye.clone(),q:player.q.clone()})
      look(arena,player,view,1/60)
    }
    assert.ok(view.eye.y>=WATER+1.19,boat.craft+' under water')
    far[boat.craft]=Math.hypot(view.eye.x-boat.p.x,view.eye.z-boat.p.z)/boat.s.x
    // The seat stays on the bridge of the ship.
    assert.ok(player.eye.distanceTo(boat.p)<boat.s.x*.5&&player.eye.y>boat.p.y+1)
    player.action('KeyZ',arena,{notify(){}})
  }
  for(const [name,share] of Object.entries(far))assert.ok(share>.6&&share<1.7,name+' '+share)
})
