import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {blame} from '../src/game/score.js'
import {vec,UP} from '../src/game/common.js'

// What the city's own missiles do must never pay the player, however late the
// consequence comes. What the player does must always pay.
await Physics.ready()

function scene(t,eye=vec(0,900,0)){
  const arena=new Arena('free'),player=new Player()
  t.after(()=>arena.dispose())
  player.eye.copy(eye)
  player.arrival=0
  const r=arena.response=new Response(arena,player)
  Object.assign(r,{level:6,points:1800,rng:()=>.37})
  r.lastKnown.copy(eye)
  r.reinforcements=()=>{}
  r.hurt=()=>{}
  const input={origin:player.eye,dir:player.dir,weapon:0,fire:false}
  const run=(seconds,ready)=>{for(let i=Math.round(seconds/dt);i>0&&!ready?.();i--)arena.step(dt,input)}
  const nothing=()=>arena.score.total===0&&r.points===1800&&Object.values(arena.score.counts).every(n=>!n)
  const city=(p,radius=7.4)=>blame(arena,true,()=>arena.blast(p.clone(),radius,vec(0,-1,0)))
  return {arena,player,r,run,nothing,city}
}

test('a tank and everything around it that a city missile blows up is free of charge',t=>{
  const {arena,r,run,nothing,city}=scene(t)
  const tank=r.deploy('tank',vec(0,1.7,0))
  assert.ok(tank)
  const car=arena.cars.find(c=>!c.active&&!c.speed)
  car.p.copy(tank.p).add(vec(4,0,0))
  arena.activate(car)
  for(let i=0;i<6&&tank.hp>0;i++)city(tank.p.clone().add(vec(0,1.6,0)))
  assert.ok(tank.wrecked&&r.wrecks.some(w=>w.burst&&w.unpaid),'its fuel goes up in the next step')
  run(3)
  assert.ok(nothing(),'points '+arena.score.total+', stars '+r.points)
  assert.ok(!arena.unpaid)
})

for(const kind of ['fighter','helicopter'])test('a '+kind+' that the city hits by mistake pays nobody, one that the player hits pays',t=>{
  const {arena,r,run,nothing}=scene(t)
  const down=(paid,x)=>{
    const u=r.deploy(kind,r.lastKnown)
    u.p.set(x,150,-330)
    u.v.set(0,0,kind==='fighter'?150:12)
    u.body.setTranslation(u.p,true)
    blame(arena,!paid,()=>r.damage(u,u.p.clone(),80,vec(0,0,1)))
    assert.ok(u.failing)
    run(16,()=>u.wrecked)
    assert.ok(u.wrecked,'it came down')
    run(.1)
  }
  down(false,-330)
  assert.ok(nothing(),'points '+arena.score.total)
  down(true,-330)
  assert.equal(arena.score.counts[kind],1)
  assert.ok(arena.score.total>=600)
})

test('a bridge that city missiles break is closed without credit',t=>{
  const {arena,run,nothing,city}=scene(t)
  const b=arena.bridges[0],middle=b.deck[Math.floor(b.deck.length/2)]
  for(let i=0;i<14&&b.roadOpen;i++){
    city(middle.p.clone().add(vec(((i%3)-1)*4,.6,0)),11)
    run(.3)
  }
  run(4,()=>!b.roadOpen)
  assert.ok(!b.roadOpen,'closed')
  assert.ok(nothing(),'points '+arena.score.total)
})

test('a car that a city missile has shoved still pays when the player shoots it up',t=>{
  const {arena,player,run,city}=scene(t)
  const car=arena.cars.find(c=>!c.active&&!c.speed&&c.kind==='car')
  city(car.p.clone().add(vec(9.5,0,0)))
  run(1.2)
  assert.ok(car.body&&!car.wrecked&&car.unpaid)
  for(let i=0;i<8&&!car.wrecked;i++){
    const from=car.p.clone().add(vec(0,14,0))
    arena.projectiles.push({kind:'auto',p:from,v:vec(0,-371,0),life:1.2})
    run(.3)
  }
  assert.ok(player&&car.wrecked)
  assert.equal(arena.score.counts.traffic,1)
})

test('a jet that flies into a thrown car pays, one that hits a wall on its own does not',t=>{
  const {arena,r,run,nothing}=scene(t)
  const alone=r.deploy('fighter',r.lastKnown),b=arena.city.towers.find(b=>b.top>70)
  alone.p.set(b.x-60,b.top-12,b.z)
  alone.v.set(150,0,0)
  run(1,()=>alone.wrecked)
  assert.ok(alone.wrecked&&nothing())
  const u=r.deploy('fighter',r.lastKnown),car=arena.cars.find(c=>!c.active&&!c.speed)
  u.p.set(-330,300,-300)
  u.v.set(0,0,150)
  car.p.set(-330,300,-284)
  arena.activate(car)
  car.body.setTranslation(car.p,true)
  car.thrown=3
  run(14,()=>u.wrecked)
  assert.ok(u.wrecked)
  assert.equal(arena.score.counts.fighter,1)
})

test('debris that meets a burning jet sets off the same explosion as a wall',t=>{
  const {arena,r,run}=scene(t),blasts=[]
  const emit=arena.emit.bind(arena)
  arena.emit=(kind,...a)=>{if(kind==='blast')blasts.push(a[1]);return emit(kind,...a)}
  const u=r.deploy('fighter',r.lastKnown)
  u.p.set(-330,300,-300)
  u.v.set(0,0,150)
  r.damage(u,u.p.clone(),80,UP)
  const before=blasts.length
  // What Arena.resolve() does with any aircraft that has lost control.
  u.crashed=true
  r.damage(u,u.p.clone(),u.hp,UP)
  run(.1)
  assert.ok(u.wrecked)
  assert.ok(blasts.slice(before).some(size=>size>=11),'sizes '+blasts)
})
