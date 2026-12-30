import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {shellStrike} from '../src/game/autocannon.js'
import {Crowd} from '../src/game/crowd.js'
import {advanceHazards} from '../src/game/hazards.js'
import {piece} from '../src/game/debris.js'
import {part,vec,quat} from '../src/game/common.js'

await Physics.ready()

function range(t){
  const arena=new Arena('free'),player=new Player()
  t.after(()=>arena.dispose())
  player.eye.set(0,900,0)
  const r=arena.response=new Response(arena,player)
  const shoot=(from,to,heavy=true)=>r.shots.push({p:from.clone(),v:to.clone().sub(from).setLength(heavy?112:191),life:2.6,heavy,unit:{}})
  const run=seconds=>{for(let i=Math.round(seconds/dt);i>0;i--){arena.time+=dt;r.advanceShots(dt)}}
  return {arena,r,shoot,run}
}

test('tank shells open facade bays at a limited rate and earn the player nothing',t=>{
  const {arena,r,shoot,run}=range(t)
  const b=arena.city.towers.filter(b=>b.rows.length>9&&Math.abs(b.x)<120&&Math.abs(b.z)<120).sort((a,c)=>c.w-a.w)[0]
  const standing=()=>b.rows.reduce((n,row)=>n+row.tiles.filter(tile=>tile.alive).length,0)
  const volley=(n,heavy)=>{
    for(let i=0;i<n;i++)shoot(vec(b.x-6+i*2,9,b.z+b.d*.5+20),vec(b.x-6+i*2,9.4,b.z),heavy)
    run(.4)
  }
  const whole=standing()
  volley(6,false)
  assert.equal(standing(),whole,'rifle rounds only leave a mark')
  volley(6,true)
  assert.equal(whole-standing(),1,'six shells at once open one bay')
  for(let i=0;i<4;i++){run(.2);volley(1,true)}
  const lost=whole-standing()
  assert.ok(lost>=3&&lost<=5,'bays lost '+lost)
  assert.equal(arena.score.total,0)
  assert.ok(!r.points&&!r.level)
  assert.ok(!arena.unpaid)
})

test('tank shells dent and shove a parked car without blowing it up',t=>{
  const {arena,shoot,run}=range(t)
  const car=arena.cars.find(c=>!c.active&&!c.speed&&c.kind!=='tanker')
  for(let i=0;i<6;i++){
    shoot(car.p.clone().add(vec(8,2,0)),car.p)
    run(.6)
  }
  assert.ok(car.active&&car.damage>.3&&car.damage<.94)
  assert.ok(!car.wrecked&&car.fuse===undefined)
  assert.equal(arena.score.total,0)
})

test('any number of shells scars a small building but never brings it down or credits the player',t=>{
  const {arena,r}=range(t),view=vec(0,900,0),dir=vec(0,-1,0)
  const b=arena.city.towers.filter(b=>b.rows.length>5&&b.rows.length<12).sort((a,c)=>a.w*a.d-c.w*c.d)[0]
  const floors=b.rows.length
  const shell=(tile,row)=>shellStrike(arena,{p:tile.p.clone(),obj:b,tile,row,normal:vec(0,0,1)},vec(0,0,-1))
  let hits=0
  for(let pass=0;pass<4;pass++)for(const row of b.rows.slice(0,3))for(const tile of row.tiles){
    if(tile.alive&&shell(tile,row))hits++
    arena.step(dt,{origin:view,dir})
  }
  for(let i=0;i<4/dt;i++)arena.step(dt,{origin:view,dir})
  assert.ok(hits>=3&&b.rows.slice(0,3).every(row=>row.scar&&row.load>=row.capacity*.8))
  assert.ok(b.rows.length===floors&&!b.failure&&!arena.falling.length)
  assert.deepEqual([arena.score.total,arena.score.collapses,r.points,r.level],[0,0,0,0])
  // Nobody shells a building that is about to fall.
  const [row]=b.rows,tile=row.tiles.find(tile=>tile.alive)
  row.load=row.capacity
  b.failure={}
  assert.equal(shell(tile,row),false)
  b.failure=null
  assert.equal(shell(tile,row),true)
})

test('people hit by debris from a tank shell do not raise the stars',t=>{
  const {arena,r}=range(t),crowd=arena.crowd=new Crowd(arena)
  const strike=unpaid=>{
    while(crowd.people.length)crowd.remove(crowd.people.length-1)
    const person=crowd.add(vec(0,0,0))
    arena.active.clear()
    arena.active.add({p:vec(0,1),q:quat(),s:vec(.2,.2,.2),mass:.08,beforeV:vec(24),beforeW:vec(),unpaid})
    advanceHazards(arena,dt)
    assert.ok(person.dead&&!arena.unpaid)
    return r.points
  }
  assert.equal(strike(true),0)
  assert.ok(strike(false)>0)
})

test('whoever moved a piece last answers for what it hits',t=>{
  const {arena}=range(t),spot=arena.cars.find(c=>!c.active&&!c.speed&&c.kind!=='tanker').p
  const stone=()=>piece(arena,part(spot.x,spot.y+1.5,spot.z+9,.8,.8,.8,0x888888),vec(),true)
  arena.unpaid=true
  const loose=stone()
  arena.unpaid=false
  assert.ok(loose.unpaid,'a shell broke it off')
  // Everything born while a shell does its work, whichever way it is made.
  arena.unpaid=true
  const slab={kind:'rubble',active:true,rubble:true,p:loose.p.clone().add(vec(2,0,0)),q:quat(),s:vec(.5,.5,.5),parts:[part(0,0,0,.5,.5,.5,0x888888)]}
  arena.addRubble(slab,vec(),false)
  arena.unpaid=false
  assert.ok(slab.unpaid)
  arena.kick(loose,vec(0,0,-4),loose.p)
  assert.ok(!loose.unpaid,'the player pushed it')
  arena.unpaid=true
  arena.kick(loose,vec(0,0,-4),loose.p)
  arena.unpaid=false
  assert.ok(loose.unpaid)
})
test('a car that the player sent into rubble from a shell still earns points',t=>{
  const paid=(own,other)=>{
    const {arena}=range(t),seen=[]
    arena.collision=()=>seen.push(!arena.unpaid)
    const body=(speed,unpaid)=>({kind:'rubble',active:true,body:{},p:vec(),q:quat(),s:vec(1,1,1),mass:1,beforeV:vec(speed),beforeW:vec(),unpaid})
    arena.resolve(body(own,false),body(other,true),{point:vec(),normal:vec(-1,0,0),first:1,second:1,energy:9})
    return seen
  }
  assert.ok(paid(20,0).every(x=>x)&&paid(20,0).length>0)
  assert.ok(paid(0,-20).every(x=>!x)&&paid(0,-20).length>0)
})
