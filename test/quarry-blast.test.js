import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {hearSystems} from '../src/game/systems.js'
import {createStructures} from '../src/game/steelwork.js'
import {createQuarry} from '../src/game/areas/quarry-works.js'
import {HUT} from '../src/game/areas/quarry-plan.js'
import {stockGarage} from '../src/game/garage.js'
import {board,drive,nearest} from '../src/game/pilot.js'
import {vec} from '../src/game/common.js'

await Physics.ready()

// Greyrock Quarry with a real player in it, who can take what is parked there.
function pit(t){
  const heard=[],player=new Player(),keys=new Set()
  const arena=new Arena('free',(kind,p,size,dir,obj)=>{
    heard.push({kind,p,size,obj})
    if(arena?.listeners)hearSystems(arena,kind,p,size,dir,obj)
  },false,{areas:['quarry']})
  t.after(()=>arena.dispose())
  player.eye.set(930,1.9,-1480)
  player.flying=false
  // One car is kept for somebody to run over.
  const car=arena.cars.find(c=>c.kind==='car'&&!c.active)
  for(const c of [...arena.cars])if(c!==car)arena.remove(c)
  arena.response=new Response(arena,player)
  arena.structures=createStructures(arena)
  arena.quarry=createQuarry(arena,player)
  stockGarage(arena)
  arena.systems=[arena.structures,arena.quarry]
  arena.listeners=arena.systems.filter(a=>a.event)
  const input={held:k=>keys.has(k),stickX:0,stickY:0,consumeFire:()=>false}
  return {arena,player,keys,heard,car,quarry:arena.quarry,
    count:kind=>heard.filter(a=>a.kind===kind).length,
    role:name=>arena.structures.list.filter(s=>s.def.role===name),
    alone(seconds,each=1/20){for(let i=Math.round(seconds/each);i>0;i--){arena.time+=each;arena.quarry.step(each)}},
    step(seconds){for(let i=Math.round(seconds/dt);i>0;i--)arena.step(dt,player.craft?drive(arena,player,input,dt):{origin:player.eye,dir:player.dir})}}
}
const points=arena=>arena.score.total

test('the quarry blasts for itself: siren, a row of charges, rock on the ground, and no points',t=>{
  const {arena,quarry,heard,count,step,alone}=pit(t),row=quarry.blasting.row.filter(m=>m.standing)
  assert.equal(quarry.blasting.state,'wait')
  quarry.blasting.at=.01
  alone(19)
  assert.equal(quarry.blasting.state,'warn')
  assert.ok(count('quarryHorn')>=4,'no siren')
  assert.equal(count('blast'),0)
  assert.ok(!quarry.running,'the trucks go on')
  alone(3)
  step(3)
  assert.equal(count('quarryBlast'),1)
  assert.equal(count('quarryCharge'),row.length)
  // The dam and everybody else hears ordinary explosions.
  assert.ok(heard.filter(a=>a.kind==='blast').length>=row.length)
  assert.ok(row.every(m=>!m.standing),'the row still stands')
  const line=heard.filter(a=>a.kind==='quarryCharge').map(a=>a.p),along=line.at(-1).clone().sub(line[0])
  assert.ok(along.length()>25&&line.every((p,i)=>!i||p.clone().sub(line[i-1]).dot(along)>0),'they do not run along the face')
  assert.equal(points(arena),0)
  alone(20)
  assert.equal(quarry.blasting.state,'wait')
  assert.ok(quarry.blasting.at>100&&quarry.blasting.row[0]!==row[0],'the next row is not ready')
})

test('a shot at the charges sets them off early',t=>{
  const {arena,quarry,count,step}=pit(t),{p}=quarry.blasting.charges[2]
  quarry.blasting.at=1e9
  arena.blast(p.clone().add(vec(-16,0,0)),6)
  step(.1)
  assert.equal(quarry.blasting.state,'wait','too far away')
  arena.blast(p.clone().add(vec(-2,1,0)),6)
  step(1.6)
  // The slab that was hit came down with the shot, the others follow.
  assert.equal(quarry.blasting.shots,1)
  assert.ok(count('quarryCharge')>=quarry.blasting.charges.length-2)
  assert.ok(points(arena)>0,'whoever did it earns it')
})

test('the store of explosives goes up in one blast after the other',t=>{
  const {arena,quarry,heard,role,step}=pit(t),store=role('store')[0].ids.get('store')
  quarry.blasting.at=1e9
  arena.structures.strike(store,1e4,store.p.clone())
  step(1.4)
  const big=heard.filter(a=>a.kind==='blast'&&a.size>=13)
  assert.ok(big.length>=5,`${big.length} large explosions`)
  // The loaded truck beside it goes up as well.
  const truck=heard.find(a=>a.kind==='loadBlast')
  assert.ok(big.every(a=>Math.hypot(a.p.x-HUT.x,a.p.z-HUT.z)<20||a.p.distanceTo(truck.p)<1))
  assert.ok(heard.some(a=>a.kind==='quarryBlast'&&a.size===60))
  assert.ok(Math.max(...big.map(a=>a.size))>=24)
})

test('the wall of the dam feels the store go up, and a row of charges only where it is hurt already',t=>{
  const {arena,role}=pit(t),dam=role('silos')[0],at=vec(HUT.x,2,HUT.z)
  // Any structure will do as a wall here.
  arena.reservoir={dam,broken:false}
  const hurt=()=>dam.members.filter(m=>m.hp<m.maxHp).length
  arena.emit('quarryBlast',at,30)
  assert.equal(hurt(),0,'a sound wall does not mind')
  arena.structures.strike(dam.members[0],dam.members[0].maxHp*.3,dam.members[0].p.clone())
  const before=dam.members[0].hp
  arena.emit('quarryBlast',at,30)
  assert.ok(hurt()===1&&dam.members[0].hp<before)
  arena.emit('quarryBlast',at,60)
  assert.ok(hurt()>=5,`${hurt()} blocks`)
  arena.reservoir=null
})

test('the preheater tower and a silo topple to the side on which their legs are gone, in a cloud of cement',t=>{
  const {arena,quarry,role,step,count}=pit(t),tower=role('preheater')[0],silos=role('silos')[0],knock=(s,id)=>arena.structures.strike(s.ids.get(id),1e5,s.ids.get(id).p.clone())
  knock(tower,'stairs4')
  assert.equal(quarry.burst.length,0,'steel stairs do not burst into lumps of concrete')
  knock(tower,'leg1-1')
  assert.equal(quarry.burst.length,1)
  assert.ok(tower.ids.get('crown').standing,'three legs carry it')
  knock(tower,'leg1-2')
  const crown=tower.ids.get('crown'),from=crown.wreck.p.clone()
  knock(silos,'foot1-1')
  const lid=silos.ids.get('silo1-2')
  assert.ok(lid.standing,'three columns carry it')
  knock(silos,'foot1-2')
  const stood=lid.wreck.p.clone()
  assert.ok(!silos.ids.get('silo0-2').wreck,'its neighbour came along')
  const before=count('quarryDust')
  step(9)
  // Both break up in the air, each time into other pieces. What counts is how many tonnes
  // lie low and well out to the east.
  const lies=s=>[...arena.structures.wrecks].filter(w=>w.structure===s&&w.p.y<20),out=(s,x)=>lies(s).filter(w=>w.p.x>x).reduce((sum,w)=>sum+w.mass,0)
  const tell=s=>lies(s).filter(w=>w.mass>20).map(w=>`${w.mass.toFixed(0)} t at ${w.p.x.toFixed(0)}, ${w.p.y.toFixed(0)}`).join('; ')
  assert.ok(out(tower,from.x+25)>90,`the tower: ${tell(tower)}`)
  assert.ok(out(silos,stood.x+8)>150,`the silo: ${tell(silos)}`)
  assert.ok(before>0)
})

test('an earthquake shakes rock out of the face',t=>{
  const {arena,quarry,step}=pit(t)
  quarry.blasting.at=1e9
  arena.emit('quakeStart',vec(900,0,-1400),1,null,{seconds:3})
  step(8)
  assert.ok(quarry.falls.lost>=5,`only ${quarry.falls.lost} slabs`)
})

// Gets in, puts a car `gap` metres ahead and holds W. Returns how far it came.
function ram({arena,player,keys,car,step},u,gap,seconds){
  player.eye.set(u.s.x*.5+1,-u.s.y*.3,-1).applyQuaternion(u.q).add(u.p)
  assert.ok(nearest(arena,player)?.obj===u,'it is not offered')
  board(arena,player,nearest(arena,player))
  step(1)
  assert.ok(player.craft?.obj===u)
  assert.ok(vec(0,1,0).applyQuaternion(u.q).y>.98,'it does not stand upright')
  const ahead=vec(0,0,-1).applyQuaternion(u.q).setY(0).normalize(),from=u.p.clone()
  arena.activate(car)
  car.p.copy(u.p).addScaledVector(ahead,gap).setY(.3+car.s.y/2)
  car.body.setTranslation(car.p,true)
  car.body.setLinvel(vec(),true)
  keys.add('KeyW')
  step(seconds)
  assert.ok(car.squeeze&&car.wrecked,'the car is still in one piece')
  assert.ok(u.hp>u.maxHp*.5&&vec(0,1,0).applyQuaternion(u.q).y>.9,'it suffered from it')
  return u.p.clone().sub(from).dot(ahead)
}
test('the haul truck can be taken from its round, and a car goes flat under it',t=>{
  const world=pit(t),[truck]=world.quarry.haul.trucks,{u}=truck
  world.quarry.blasting.at=1e9
  assert.ok(Math.abs(u.p.y-2.9)<.7,`its middle is ${u.p.y} m up`)
  const far=ram(world,u,15,6)
  assert.ok(truck.free&&far>17,`it came ${far.toFixed(1)} m far`)
})

test('the bulldozer beside the haul road drives, and a car goes flat under it as well',t=>{
  const world=pit(t),u=world.arena.garage.find(a=>a.kind==='dozer').obj
  world.quarry.blasting.at=1e9
  const far=ram(world,u,11,8)
  assert.ok(far>13,`it came ${far.toFixed(1)} m far`)
})
