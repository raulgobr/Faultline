import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {vec} from '../src/game/common.js'
import {HARBOR,WATER,onLand} from '../src/game/world.js'
import {boatsAt,courses,vessels} from '../src/game/boats.js'
import {QUAY,berths} from '../src/game/vessels.js'
import {sideAt} from '../src/game/hull-mesh.js'
import {drive,look,nearest} from '../src/game/pilot.js'
import {strikeBoat} from '../src/game/boat-damage.js'

await Physics.ready()

const [FERRY,LAUNCH,TUG]=[0,1,2],[FREIGHTER,CUTTER,MOTORBOAT]=[4,5,6]
// The harbour with somebody in it who can hold keys down.
function harbour(t){
  const cues=[],arena=new Arena('free',(kind,p,size,dir,obj)=>cues.push({kind,p,size,obj}))
  t.after(()=>arena.dispose())
  const player=new Player(),keys=new Set()
  const input={held:k=>keys.has(k),consumeFire:()=>keys.has('Fire'),stickX:0,stickY:0}
  player.eye.set(0,120,0)
  arena.trafficGrid.player=player
  const run=(seconds,held='',each=null)=>{
    keys.clear()
    for(const k of held.split(' '))if(k)keys.add({W:'KeyW',S:'KeyS',A:'KeyA',D:'KeyD'}[k]??k)
    for(let i=Math.round(seconds/dt);i>0;i--){
      arena.step(dt,player.craft?drive(arena,player,input,dt):{origin:player.eye,dir:player.dir})
      if(each?.()===false)break
    }
  }
  run(dt)
  const board=i=>{
    const boat=arena.boats[i],land=boat.p.z<QUAY+12&&boat.p.z>QUAY
    player.eye.set(boat.p.x,land?2:boat.p.y+7,boat.p.z-(land?boat.s.z*.5+3:0))
    player.action('KeyZ',arena,{notify(){}})
    return boat
  }
  return {arena,player,cues,run,board}
}
// Puts a boat somewhere else in the harbour, at rest or under way.
function moveTo(boat,x,z,yaw,speed=0){
  boat.p.x=x
  boat.p.z=z
  boat.yaw=yaw
  boat.v.set(Math.cos(yaw)*speed,0,-Math.sin(yaw)*speed)
  boat.push.set(0,0,0)
}
const speedOf=boat=>Math.hypot(boat.v.x,boat.v.z)
// Points along both sides of the hull, where it is widest.
function outline(boat){
  const cos=Math.cos(boat.yaw),sin=Math.sin(boat.yaw),out=[]
  for(let u=-.49;u<=.49;u+=.07)for(const side of [-1,1]){
    const x=u*boat.s.x,z=side*sideAt(x,boat.s.x,boat.s.z,boat.oval)
    out.push([boat.p.x+cos*x+sin*z,boat.p.z-sin*x+cos*z])
  }
  return out
}

test('three vessels lie at the south quay and wait',t=>{
  const {arena,run}=harbour(t)
  assert.deepEqual(arena.garage.filter(a=>a.kind==='boat').map(a=>a.name),['Container ship','Coast guard cutter','Motor boat'])
  run(9)
  for(const [i,berth] of berths.entries()){
    const boat=arena.boats[courses.length+i]
    assert.ok(boat.moored&&!boat.loose&&boat.afloat,boat.craft)
    assert.ok(Math.hypot(boat.p.x-berth.x,boat.p.z-berth.z)<.01)
    // Clear of the wall, and the body is where the picture is.
    assert.ok(outline(boat).every(([,z])=>z>QUAY+.2),boat.craft+' touches the wall')
    assert.ok(vec().copy(boat.body.translation()).distanceTo(boat.p)<.05)
    assert.ok(boat.s.x*.5<=berth.half[0]+.6&&boat.s.z*.5<=berth.half[1]+.1)
  }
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
  player.eye.set(cutter.p.x,2,cutter.p.z-40)
  let said=''
  player.action('KeyZ',arena,{notify:text=>said=text})
  assert.ok(!player.craft&&said)
  player.eye.set(cutter.p.x,2,cutter.p.z-7)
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
  const small=measure(MOTORBOAT,-150,290),large=measure(FREIGHTER,-120,290)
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

test('the quay stops a boat, and it pays for the blow',t=>{
  const {arena,run,board,player,cues}=harbour(t),boat=board(MOTORBOAT)
  moveTo(boat,-20,280,Math.PI/2)
  let dry=0
  run(6,'W ShiftLeft',()=>{if(outline(boat).some(([x,z])=>onLand(x,z,-1.4)))dry++})
  assert.equal(dry,0)
  assert.ok(speedOf(boat)<3)
  assert.ok(player.craft.hp<player.craft.maxHp*.85&&player.craft.hp>0,'hp '+player.craft.hp)
  assert.ok(cues.some(c=>c.kind==='crumple'))
})

test('the harbour ends softly and turns a boat back',t=>{
  const {run,board}=harbour(t),boat=board(MOTORBOAT)
  moveTo(boat,-440,180,Math.PI)
  let least=0
  run(14,'W ShiftLeft',()=>{least=Math.min(least,boat.p.x)})
  assert.ok(least>HARBOR.left-1,'got to '+least)
  assert.ok(Math.cos(boat.yaw)>-.3,'still heading out')
})

test('a freighter at speed brings a bridge down and carries on',t=>{
  const {arena,run,board,player}=harbour(t),ship=board(FREIGHTER)
  const bridge=arena.bridges.find(b=>b.origin.x>200),whole=bridge.units.filter(u=>u.standing).length
  // The east bridge crosses the water at z -56 between its piers.
  moveTo(ship,350,20,Math.PI/2,8)
  run(9,'W ShiftLeft')
  const standing=bridge.units.filter(u=>u.standing).length
  assert.ok(standing<whole-1,`${whole} members, ${standing} left`)
  assert.ok(player.craft?.obj===ship,'the ship survives it')
  assert.ok(player.craft.hp<player.craft.maxHp*.97)
  assert.ok(ship.p.z<0,'and is still moving on, '+ship.p.z)
})

test('a motor boat does not bring a bridge down, the bridge stops it',t=>{
  const {arena,run,board,player}=harbour(t),boat=board(MOTORBOAT)
  const bridge=arena.bridges.find(b=>b.origin.x>200),whole=bridge.units.filter(u=>u.standing).length
  const footing=bridge.units.find(u=>u.role!=='deck'&&u.p.y<0&&u.s.x>8)??bridge.units.find(u=>u.role==='pier')
  moveTo(boat,footing.p.x,footing.p.z+34,Math.PI/2,12)
  run(4,'W ShiftLeft')
  assert.ok(bridge.units.filter(u=>u.standing).length>=whole-1)
  assert.ok(!player.craft||player.craft.hp<player.craft.maxHp)
  assert.ok(boat.p.z>footing.p.z,'went through the footing')
})

test('ramming hurts both, the lighter one more',t=>{
  const {arena,run,board,player}=harbour(t),ship=board(CUTTER),other=arena.boats[LAUNCH]
  const ahead=vec().copy(other.v).normalize(),from=other.p.clone().addScaledVector(vec(-ahead.z,0,ahead.x),46)
  const to=other.p.clone().addScaledVector(other.v,3.4)
  moveTo(ship,from.x,from.z,Math.atan2(-(to.z-from.z),to.x-from.x),13)
  run(6,'W ShiftLeft',()=>other.hp===other.maxHp)
  run(.5)
  const lost=b=>1-Math.max(0,b.hp)/b.maxHp
  assert.ok(lost(other)>.4,'launch lost '+lost(other))
  assert.ok(lost(ship)>.01&&lost(ship)<lost(other)*.6,'cutter lost '+lost(ship))
  assert.ok(player.craft?.obj===ship)
})

test('whoever steers a sinking boat gets out above the water',t=>{
  const {arena,run,board,player}=harbour(t),boat=board(CUTTER)
  moveTo(boat,-60,290,0)
  run(3,'W')
  const points=arena.score.total
  strikeBoat(arena,boat,boat.p.clone().setY(-2),vec(0,0,1),boat.maxHp*2,8,true)
  run(dt)
  assert.ok(!player.craft&&!arena.physics.driven)
  assert.ok(player.flying&&player.eye.y>2,'at '+player.eye.y)
  assert.ok(player.arrival>1,'protected for a moment')
  assert.equal(arena.score.total,points)
  run(30)
  assert.ok(boat.gone&&!boat.fittings)
})

test('fire of the city forces wears the ship down and throws the player out at the end',t=>{
  const {arena,run,board,player}=harbour(t),boat=board(MOTORBOAT)
  moveTo(boat,-60,290,0)
  run(1)
  const {craft}=player
  craft.hp-=craft.maxHp*.5
  assert.ok(Math.abs(boat.hp/boat.maxHp-.5)<.01,'one strength, whoever takes it')
  craft.hp=0
  run(dt)
  assert.ok(!player.craft)
})

test('leaving at the quay puts the player ashore, leaving at sea in the air',t=>{
  const {run,board,player,arena}=harbour(t),boat=board(CUTTER)
  run(1)
  player.action('KeyZ',arena,{notify(){}})
  assert.ok(!player.craft&&onLand(player.eye.x,player.eye.z)&&player.eye.y<3&&!player.flying)
  assert.ok(boat.left&&arena.garage.some(a=>a.obj===boat))
  board(CUTTER)
  assert.ok(player.craft?.obj===boat,'and back on board')
  moveTo(boat,-60,290,0,9)
  run(1,'W')
  player.action('KeyZ',arena,{notify(){}})
  assert.ok(player.flying&&player.eye.y>WATER+6)
  // The crew takes the way off, and it stays where it is.
  run(25)
  const {x}=boat.p
  assert.ok(speedOf(boat)<.4,'still at '+speedOf(boat))
  run(4)
  assert.ok(Math.abs(boat.p.x-x)<1.5&&boat.afloat)
})

test('a boat on its course waits for a ship that lies in its way',t=>{
  const {arena,run,board,player}=harbour(t),ship=board(FREIGHTER),ferry=arena.boats[FERRY]
  const ahead=boatsAt(arena.time+16)
  moveTo(ship,ahead[0],ahead[1],Math.PI/2)
  ship.v.set(0,0,0)
  run(22)
  assert.ok(ferry.way<.1,'way '+ferry.way)
  assert.ok(ferry.hp===ferry.maxHp&&ship.hp===ship.maxHp)
  // It goes on once the way is free.
  moveTo(ship,-380,150,0)
  run(8)
  assert.ok(ferry.way>.5)
  assert.ok(player.craft)
})

test('the tug lets its barge go',t=>{
  const {arena,run,board}=harbour(t),count=arena.boats.length,tug=board(TUG)
  const barge=arena.boats[count]
  assert.ok(barge?.craft==='barge'&&barge.body&&barge.p.distanceTo(tug.p)>30)
  assert.ok(tug.parts.every(a=>a.p.x>-12)&&tug.hulls.every(a=>a.p.x>-12))
  run(5,'W ShiftLeft')
  assert.ok(barge.p.distanceTo(tug.p)>42,'it stays behind')
  arena.blast(barge.p.clone().setY(-1),9)
  arena.blast(barge.p.clone().setY(-1),9)
  assert.ok(barge.hp<barge.maxHp)
})

test('a new ship comes in along the quay for a lost one',t=>{
  const {arena,run,player}=harbour(t),lost=arena.boats[MOTORBOAT],berth=vessels[MOTORBOAT]
  player.eye.set(-150,140,-150)
  strikeBoat(arena,lost,lost.p.clone(),vec(0,1,0),99,0)
  run(18)
  assert.ok(lost.gone)
  assert.ok(!arena.garage.some(a=>a.obj===lost))
  lost.sunkAt=-1e3
  run(dt*2)
  const next=arena.boats[MOTORBOAT]
  assert.ok(next!==lost&&!next.moored&&Math.abs(next.p.x-berth.from)<4)
  let dry=0
  run(berth.time+2,'',()=>{if(outline(next).some(([x,z])=>onLand(x,z,-1.6)))dry++})
  assert.equal(dry,0)
  assert.ok(next.moored&&!next.loose&&next.hp===next.maxHp)
  assert.ok(Math.hypot(next.p.x-berth.x,next.p.z-berth.z)<.05)
  assert.ok(next.parts.some(a=>a.rope)&&arena.garage.some(a=>a.obj===next))
})

test('the deck gun of the cutter hits what the crosshair is on',t=>{
  const {arena,run,board,player,cues}=harbour(t),ship=board(CUTTER),target=arena.boats[FERRY]
  moveTo(ship,target.p.x-70,target.p.z-12,0)
  run(1.3)
  assert.ok(player.craft.armed)
  const view={alpha:1},shoot=()=>{
    const to=target.p.clone().setY(WATER+3).addScaledVector(target.v,.25).sub(player.craft.eye).normalize()
    player.yaw=Math.atan2(-to.x,-to.z)
    player.pitch=Math.asin(to.y)
    player.orient()
    Object.assign(view,{eye:player.eye.clone(),q:player.q.clone()})
    look(arena,player,view,1/60)
  }
  // The barrel needs a moment to come round before the first shot leaves it.
  run(3,'Fire',shoot)
  const shots=cues.filter(c=>c.kind==='rifle').length
  assert.ok(shots>8&&shots<20,shots+' shots in three seconds')
  assert.ok(target.hp<target.maxHp*.8,'ferry at '+target.hp)
  assert.equal(player.craft.hp,player.craft.maxHp)
  // Off duty the gun is part of the ship again.
  player.action('KeyZ',arena,{notify(){}})
  assert.ok(!ship.fittings&&ship.parts.some(a=>a.gun))
})

test('containers go overboard and float on for a while',t=>{
  const {arena,run}=harbour(t),ship=arena.boats[FREIGHTER],crates=()=>ship.parts.reduce((n,a)=>n+(a.crate??0),0)
  const before=crates()
  // Low on the seaward side of the after bay.
  const at=vec(-19,8,7).applyQuaternion(ship.q).add(ship.p)
  for(let i=0;i<3;i++)arena.blast(at,9.65)
  assert.ok(crates()<before,'nothing fell')
  assert.equal(ship.parts.filter(a=>a.crate).every(a=>Math.abs(a.s.y-(a.crate*2.6-.04))<1e-6),true)
  run(6)
  const afloat=arena.flotsam.filter(o=>o.radius>6&&!o.waiting)
  assert.ok(afloat.length,'none came up')
  assert.ok(afloat.every(o=>Math.abs(o.p.y-WATER)<1.7&&!onLand(o.p.x,o.p.z)))
  assert.ok(ship.hp<ship.maxHp&&ship.afloat)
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
