import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {stepSize as dt} from '../src/game/physics.js'
import {WATER,onLand} from '../src/game/world.js'
import {vessels} from '../src/game/boats.js'
import {look} from '../src/game/pilot.js'
import {strikeBoat} from '../src/game/boat-damage.js'
import {CUTTER,FERRY,FREIGHTER,MOTORBOAT,TUG,harbour,moveTo,outline,speedOf} from './helpers/harbour.js'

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

for(const [name,i] of [['motor boat',MOTORBOAT],['cutter',CUTTER]])test(`a new ${name} comes in along the quay for a lost one`,t=>{
  const {arena,run,player}=harbour(t),lost=arena.boats[i],berth=vessels[i]
  player.eye.set(-150,140,-150)
  strikeBoat(arena,lost,lost.p.clone(),vec(0,1,0),lost.maxHp,0)
  run(18)
  assert.ok(lost.gone)
  assert.ok(!arena.garage.some(a=>a.obj===lost))
  lost.sunkAt=-1e3
  run(dt*2)
  const next=arena.boats[i]
  assert.ok(next!==lost&&!next.moored&&Math.abs((berth.alongZ?next.p.z:next.p.x)-berth.from)<4)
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

test('under way the deck gun allows for the speed of its own ship',t=>{
  const {arena,run,board,player}=harbour(t),ship=board(CUTTER)
  moveTo(ship,-120,290,0,14)
  run(1.3,'W ShiftLeft')
  const mark=vec(ship.p.x+40,WATER,ship.p.z+140),{craft}=player,view={alpha:1},missed=[]
  assert.ok(!onLand(mark.x,mark.z))
  const point=()=>{
    const to=mark.clone().sub(craft.eye).normalize()
    player.yaw=Math.atan2(-to.x,-to.z)
    player.pitch=Math.asin(to.y)
    player.orient()
    Object.assign(view,{eye:player.eye.clone(),q:player.q.clone()})
    look(arena,player,view,1/60)
  }
  // First the barrel comes round.
  run(1.7,'W ShiftLeft',point)
  let known=new Set(arena.projectiles)
  run(1.5,'W ShiftLeft Fire',()=>{
    for(const {p,v} of arena.projectiles.filter(shot=>!known.has(shot))){
      const time=p.distanceTo(craft.aim.p)/v.length()
      missed.push(p.clone().addScaledVector(v,time).setY(p.y+(v.y-4.905*time)*time).distanceTo(craft.aim.p))
    }
    known=new Set(arena.projectiles)
    point()
  })
  assert.ok(speedOf(ship)>9,'under way at '+speedOf(ship).toFixed(1))
  assert.ok(missed.length>4,missed.length+' shots')
  const mean=missed.reduce((sum,d)=>sum+d,0)/missed.length
  assert.ok(mean<.9,'the shells pass '+mean.toFixed(1)+' m beside the crosshair')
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
