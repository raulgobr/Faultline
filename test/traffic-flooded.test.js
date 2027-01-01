import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MAT,rot,seeded,vec} from '../src/game/common.js'
import {release} from '../src/game/dispatch.js'
import {buildUnit} from '../src/game/fleet.js'
import {GroundLight} from '../src/game/ground-light.js'
import {Physics} from '../src/game/physics.js'
import {alight,nearest} from '../src/game/pilot.js'
import {streetCar} from '../src/game/traffic.js'
import {createUtilities} from '../src/game/utilities.js'
import {Water} from '../src/game/utilities-water.js'
import {atTheWheel,flat,town} from './helpers/wheels.js'
import {stage} from './helpers/sound-stage.js'

await Physics.ready()

// Broadway with a hole in it, 22 m wide and nearly 4 m deep. With `wet` it has broken the
// main and is full of water to just below the street.
const X=2.5,Z=-80
function pit(t,{wet=true,size=20,...who}={}){
  const world=town(t,who),{arena,player}=world,at=vec(X,0,Z)
  const utilities=arena.utilities=createUtilities(arena)
  arena.systems=[utilities]
  player.eye.set(X+22,30,Z)
  const bowl=arena.craters.hit(at,size)
  arena.excavate(bowl,at)
  const pool=wet?utilities.water.open(at,bowl.radius):null
  while(pool?.share<1)utilities.step(1/60)
  // `dx` and `dz` from the middle of the hole, `up` metres above the ground there.
  const put=(o,dx,dz,{yaw=0,v=vec(),up=.6}={})=>{
    o.p.set(X+dx,(arena.craters.heightAt(X+dx,Z+dz)??0)+o.s.y*.5+up,Z+dz)
    o.q.copy(rot(0,yaw))
    arena.objects.push(o)
    arena.physics.attach(o,true)
    arena.activate(o)
    o.body.setLinvel(v,true)
    return o
  }
  const drives=(kind='car')=>{
    const car=streetCar(900+arena.cars.length,10,seeded(4),kind)
    arena.cars.push(car)
    return car
  }
  // Something pushes it over the rim, and it slides down into the water.
  const push=kind=>put(drives(kind),0,-10,{yaw:Math.PI,v:vec(0,0,10),up:.2})
  const unit=kind=>Object.assign(buildUnit(kind),{military:true,dislodged:true,stopped:true,hp:200,maxHp:200,
    p:vec(),q:rot(0,0),v:vec(),speed:0,age:0,fired:0,settle:0,settleAt:0,route:null,crew:null})
  const away=p=>Math.hypot(p.x-X,p.z-Z)
  return {...world,utilities,pool,bowl,put,push,drives,unit,away}
}
const lit=car=>car.full.filter(a=>a.mat===MAT.GLOW).length
// Nobody is paid, and nobody is told. Only the driver reads of his own car.
const unpaid=({arena,count},told=0)=>{
  const {score}=arena
  return score.total===0&&score.vehicles===0&&Object.values(score.fatalities).every(n=>n===0)&&count('notice')===told
}

test('a car that is pushed into a flooded crater stalls for good, and a moment later its lamps go out',t=>{
  const world=pit(t),{arena,run}=world,car=world.push()
  run(4,'',()=>!car.stalled)
  assert.ok(car.stalled>0&&!car.dark&&lit(car)>3,`stalled ${car.stalled}, ${lit(car)} lamps are on`)
  run(4)
  assert.ok(car.dark&&lit(car)===0,`${lit(car)} lamps are still on`)
  const from=car.p.clone()
  run(6)
  assert.ok(arena.cars.includes(car)&&car.body&&car.active&&!car.wrecked,'it lies there')
  assert.ok(car.p.distanceTo(from)<.3,`it has moved ${car.p.distanceTo(from)} m`)
  assert.ok(unpaid(world),`${arena.score.total} points, ${arena.score.vehicles} vehicles`)
})

test('the driver gets out of the stalled car and walks up out of the water',t=>{
  const world=pit(t,{crowd:true}),{arena,run,put,drives,away,bowl}=world
  const car=put(drives(),0,1),{driver}=car
  run(4)
  assert.ok(car.stalled&&!car.occupied&&driver.state==='escaped',driver.state)
  assert.ok(arena.crowd.people.includes(driver))
  run(20)
  assert.ok(!driver.dead&&away(driver.p)>bowl.radius,`${away(driver.p)} m from the middle`)
  assert.ok(arena.score.trapped===0&&unpaid(world))
})

test('the others stop or turn at the hole, and nobody runs into anybody',t=>{
  const world=pit(t,{traffic:true}),{arena,run,put,drives,away,bowl}=world
  const car=put(drives(),0,1),loose=()=>[...arena.active].filter(o=>o.vehicle)
  run(4)
  const before=loose(),bumps=world.count('crumple'),drove=new Map()
  for(const c of arena.cars)if(!c.active&&c.speed&&away(c.p)<70)drove.set(c,c.p.clone())
  assert.ok(car.stalled&&drove.size>4,`${drove.size} cars drive nearby`)
  let closest=99
  run(30,'',()=>{for(const c of drove.keys())if(!c.active)closest=Math.min(closest,away(c.p))})
  assert.ok(loose().length===before.length,`${loose().length-before.length} more have lost the road`)
  assert.equal(world.count('crumple'),bumps)
  assert.ok(closest>bowl.radius-1,`one came within ${closest} m of the middle`)
  const moved=[...drove].filter(([c,p])=>c.p.distanceTo(p)>15).length
  assert.ok(moved>drove.size*.3,`${moved} of ${drove.size} have got on`)
})

test('tanks, carriers and trucks wade through',t=>{
  const {run,put,unit,drives,pool}=pit(t)
  const heavy=[put(unit('tank'),0,0),put(drives('lorry'),0,-9),put(unit('truck'),0,10)]
  heavy.push(put(unit('apc'),0,0,{up:3}))
  run(5)
  for(const o of heavy)assert.ok(!o.stalled&&!o.dark,`the ${o.kind} has stalled`)
  assert.ok(pool.level-heavy[0].p.y+heavy[0].s.y*.5>1.5,'the tank stands deep in the water')
})

test('a dry crater stalls nobody, and neither does a puddle',t=>{
  const dry=pit(t,{wet:false}),car=dry.push()
  dry.run(5)
  assert.ok(car.p.y-car.s.y*.5<-.6&&!car.stalled&&lit(car)>3,`${car.p.y}`)
  // The main has just burst, and the water only wets the tyres.
  const world=pit(t),low=world.put(world.drives(),0,0)
  Object.assign(world.pool,{level:low.p.y-low.s.y*.5+.2})
  world.run(2)
  assert.ok(!low.stalled)
})

test('a patrol car stalls as well, and its beacons go out',t=>{
  const world=pit(t,{response:true}),{arena,run,away}=world,{response}=arena
  Object.assign(response,{level:1,coolAt:1e9,advance:1e9,dispatch:1e9,nextFire:1e9})
  const u=response.deploy('patrol',vec(X,1.7,Z))
  assert.ok(u)
  release(arena,u)
  u.p.set(X,arena.craters.heightAt(X,Z)+u.s.y*.5+.1,Z)
  u.q.copy(rot(0,0))
  u.body.setTranslation(u.p,true)
  u.body.setRotation(u.q,true)
  u.body.setLinvel(vec(),true)
  const flashes={true:0,false:0}
  run(8,'',()=>{flashes[!!u.dark]+=u.strobes.filter(l=>l.a.mat===MAT.GLOW).length})
  assert.ok(u.stalled&&u.dark&&u.hp>0&&away(u.p)<4)
  assert.ok(flashes.false>9&&flashes.true===0,`${flashes.true} flashes after the lamps are dead`)
  assert.ok(unpaid(world))
})

test('the car of the player stutters in deep water and gets out again if he is quick',t=>{
  const far=wet=>{
    const world=pit(t,{wet,size:17}),car=atTheWheel(world,'suv',{x:X,z:Z+20,speed:11}),{craft}=world.player
    let soaked=0
    world.run(7,'KeyW',()=>{soaked=Math.max(soaked,craft.wet)})
    assert.ok(world.player.craft===craft&&!car.stalled&&car.p.z<Z-12,`it got ${Z-car.p.z} m past the middle`)
    return {soaked,z:car.p.z}
  }
  const dry=far(false),wet=far(true)
  assert.ok(dry.soaked===0&&wet.soaked>1,`${wet.soaked} s in the water`)
  assert.ok(wet.z>dry.z+5,`${wet.z-dry.z} m behind`)
})

test('whoever stands in the water with his car loses it after some seconds, gets out with Z and pays nothing',t=>{
  const world=pit(t),{arena,player,run}=world
  const car=atTheWheel(world,'suv',{x:X,z:Z+30}),{craft}=player
  car.body.setTranslation(vec(X,arena.craters.heightAt(X,Z)+car.s.y*.5+.1,Z),true)
  run(2)
  assert.ok(craft.wet>1&&!car.stalled&&!car.dark,'not at once')
  run(7)
  assert.ok(car.stalled&&car.dark&&player.craft===craft&&craft.hp===craft.maxHp,`${craft.hp} of ${craft.maxHp}`)
  const from=car.p.clone()
  run(3,'KeyW')
  assert.ok(car.p.distanceTo(from)<.5&&flat(car)<.2,`it still drives ${car.p.distanceTo(from)} m`)
  const s=stage(t)
  s.player.craft=craft
  s.run(1)
  assert.ok(!s.audio.loops.live.has('own engine'),'the engine is heard')
  assert.ok(alight(arena,player)&&!player.craft)
  run(1)
  assert.ok(nearest(arena,player)?.obj!==car,'nobody offers him a dead car')
  assert.ok(unpaid(world,1)&&!car.wrecked,'told once that the engine has drowned')
})

test('a car without current throws no light on the road',()=>{
  const car=Object.assign(streetCar(7,10,seeded(4),'car'),{p:vec(0,.845,-6)}),pools=new GroundLight()
  const shining=()=>{
    pools.begin(2)
    pools.prop(car,2)
    return pools.spill.shapes.get('billboard').count
  }
  assert.equal(shining(),4)
  car.dark=true
  assert.equal(shining(),0)
})

test('without a flooded crater nobody even looks at the cars',()=>{
  const arena={time:0,physics:{},get active(){throw new Error('looked')}},water=new Water(arena,null,()=>.5)
  water.damp.push({wet:9})
  for(let i=0;i<120;i++)water.step(1/60)
  water.pools.push({x:0,z:0,radius:5,floor:-3,level:-.24,share:1,age:0,flow:0})
  assert.throws(()=>{for(let i=0;i<120;i++)water.step(1/60)},/looked/)
})
