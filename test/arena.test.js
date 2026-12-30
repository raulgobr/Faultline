import { test } from 'node:test'
import assert from 'node:assert/strict'
import {MAX_RUBBLE} from '../src/game/debris.js'
import { Arena } from '../src/game/arena.js'
import { Physics, stepSize } from '../src/game/physics.js'
import { Player } from '../src/game/player.js'
import { Score } from '../src/game/score.js'
import { H, MAT, RUN_TIME, TOOLS, rot, vec } from '../src/game/common.js'

await Physics.ready()

const entry=()=>({origin:vec(3,66,96),dir:vec(0,0,-1).applyQuaternion(rot(-.28,-.335))})
function setup(t,mode='free'){
  const history=[]
  const arena=new Arena(mode,(type,p,size)=>{
    assert.ok(Number.isFinite(p.x+p.y+p.z+size),type+' must have a finite location and magnitude')
    history.push({type,p,size})
  })
  t.after(()=>arena.dispose())
  const frames=(n,controls={})=>{
    const input={...entry(),...controls}
    for(let i=0;i<n;i++){
      arena.step(stepSize,input)
      arena.score.tick(stepSize)
    }
  }
  const events=type=>history.filter(e=>e.type===type)
  return {arena,frames,events}
}

test('a breach opens in the rendered floor panels and in player collision',t=>{
  const {arena:a,frames,events}=setup(t)
  const {origin,dir}=entry()
  const target=a.physics.ray(origin,dir)
  assert.equal(target.obj.kind,'tower')
  const tower=target.obj
  const intact=tower.levels
  const eye=vec(target.p.x,50.2,target.p.z+1)
  a.physics.move(eye,vec(0,0,-2))
  assert.ok(eye.z>target.p.z)
  frames(1,{fire:true})
  assert.equal(a.projectiles.length,1)
  frames(26)
  assert.equal(a.projectiles.length,0)
  assert.equal(events('blast').length,1)
  assert.ok(tower.rows.some(r=>r.scar>0 && r.load<r.capacity))
  assert.equal(intact,tower.rows.length)
  assert.ok(a.physics.ray(origin,dir).dist>target.dist+4)
  a.physics.move(eye,vec(0,0,-2))
  assert.ok(eye.z<target.p.z)
  assert.ok(a.score.total>0)
})

test('exposed office furniture rests on its floor, can be grabbed and can be thrown',t=>{
  const {arena:a,frames,events}=setup(t)
  frames(1,{fire:true})
  frames(53)
  const desk=a.objects.find(o=>o.kind==='desk')
  assert.ok(desk)
  assert.ok(a.objects.some(o=>o.kind==='chair'))
  const start=desk.p.clone()
  frames(24)
  assert.ok(desk.p.distanceTo(start)<.03)
  const origin=desk.p.clone().add(vec(0,1.4,0)),dir=vec(0,-1,0)
  assert.ok(a.physics.ray(origin,dir,10,null,true).obj===desk)
  assert.ok(a.grab(origin,dir))
  assert.ok(a.held===desk)
  assert.equal(desk.body.gravityScale(),0)
  frames(1,{origin,dir:vec(0,0,1),fire:true})
  assert.ok(a.held===null)
  assert.equal(desk.body.gravityScale(),1)
  assert.equal(events('throw').length,1)
})

test('the player lands, launches, grapples toward a wall and returns to the plaza',t=>{
  const {arena}=setup(t)
  const player=new Player()
  const action=code=>player.action(code,arena,{notify(){}},{play(){}})
  const move=(frames,...keys)=>{
    const input={stickX:0,stickY:0,held:key=>keys.includes(key)}
    for(let i=0;i<frames;i++)player.move(stepSize,input,arena)
  }
  move(120,'KeyC','ShiftLeft')
  assert.ok(player.grounded && !player.flying)
  assert.ok(player.eye.y<2)
  action('Space')
  move(24,'Space')
  assert.ok(player.flying && !player.grounded && player.eye.y>6)
  action('KeyR')
  action('KeyQ')
  const anchor=player.tether.clone()
  assert.ok(player.eye.distanceTo(anchor)>50)
  move(90,'KeyQ')
  assert.ok(player.eye.distanceTo(anchor)<5)
  assert.ok(player.eye.z>anchor.z)
  move(1)
  assert.equal(player.tether,null)
  action('KeyR')
  assert.ok(player.eye.equals(entry().origin))
  assert.ok(player.dir.equals(entry().dir))
  assert.equal(player.velocity.lengthSq(),0)
})

test('two bolts cut a loaded storey, rotate the upper floors and strike the next building',t=>{
  const {arena:a,frames,events}=setup(t)
  const {origin,dir}=entry()
  const tower=a.physics.ray(origin,dir).obj
  const initial=tower.rows.length
  frames(36,{fire:true})
  frames(60)
  assert.equal(events('shoot').length,2)
  assert.equal(a.falling.length,1)
  const chunk=a.falling[0]
  assert.ok(chunk.tower===tower)
  assert.equal(tower.rows.length+chunk.layers.length+1,initial)
  assert.equal(a.score.floors,initial-tower.rows.length)
  // The storey it stands on gives way first. The lean builds up as the block
  // eats its way down, until it breaks and its pieces go their own way.
  const before=chunk.q.clone()
  frames(60)
  assert.ok(chunk.velocity.y< -1&&before.angleTo(chunk.q)>.02)
  let lean=0,pieces=0
  for(let i=0;i<240;i++){
    frames(1)
    const mine=a.falling.filter(s=>s.tower===tower)
    pieces=Math.max(pieces,mine.length)
    for(const s of mine)lean=Math.max(lean,s.angle)
  }
  assert.ok(lean>.2&&pieces>1)
  assert.ok(events('impact').length>0)
  assert.ok(a.city.towers.some(b=>b!==tower && b.rows.some(r=>r.scar>0)))
  assert.ok(a.rubble.size>0)
  assert.ok(a.physics.scene.colliders.len()===a.physics.targets.size+1)
})

test('a level arc cut can sever a single storey without vaporizing the whole tower',t=>{
  const {arena:a,frames,events}=setup(t)
  const origin=vec(28,42,90)
  const tower=a.physics.ray(origin,vec(0,0,-1)).obj
  const seam=Math.floor((origin.y-tower.base)/H)
  for(let n=0;n<12;n++) {
    const dir=vec(15+2.35*n,42,41).sub(origin).normalize()
    // Dwell for two pulses so the cutter reaches behind the first wall.
    frames(8,{origin,dir,weapon:1,fire:true})
    assert.ok(a.beam)
  }
  frames(20)
  assert.equal(a.beam,null)
  assert.ok(events('spark').length>0)
  assert.equal(tower.rows.length,seam)
  // The floors above have just come down on the storey below the cut. It may
  // be giving way already, but nothing deeper is touched.
  assert.ok(tower.rows.slice(0,-1).every(row=>!row.scar))
})

test('the gravity well lifts nearby traffic, then releases it in one blast',t=>{
  const {arena:a,frames,events}=setup(t)
  const origin=vec(0,20,90),dir=vec(0,-1,0)
  const car=a.cars.find(c=>c.p.distanceToSquared(vec(0,0,90))<49 && c.speed===0)
  assert.ok(car)
  frames(90,{origin,dir,weapon:2,fire:true})
  assert.equal(a.wells.length,1)
  assert.ok(car.active)
  assert.ok(car.p.y>2)
  assert.ok(car.p.distanceTo(a.wells[0].p)<13)
  frames(115,{origin,dir,weapon:2,fire:true})
  assert.equal(a.wells.length,0)
  assert.equal(events('well').length,1)
  assert.equal(events('blast').filter(e=>e.size>20).length,1)
  assert.ok(a.cooldowns[2]>0)
})

test('meteor fire schedules a staggered barrage and obeys cooldown',t=>{
  const {arena:a,frames,events}=setup(t)
  frames(1,{fire:true,weapon:3})
  assert.equal(a.projectiles[0].kind,'meteor')
  assert.equal(a.cooldowns[3],TOOLS[3].cooldown)
  assert.ok(a.projectiles[0].v.y<0)
  frames(190,{fire:true,weapon:3})
  assert.equal(events('meteor').length,1)
  assert.ok(events('blast').length>=5)
  assert.equal(a.projectiles.length,0)
  assert.ok(a.score.floors>0)
})

test('grabbing removes a structural plate and firing throws it with continuous collision',t=>{
  const {arena:a,frames,events}=setup(t)
  const {origin,dir}=entry()
  const tower=a.physics.ray(origin,dir).obj
  assert.ok(a.grab(origin,dir))
  assert.equal(tower.rows.reduce((sum,r)=>sum+r.scar,0),1)
  const plate=a.held
  assert.equal(plate.kind,'rubble')
  frames(60)
  assert.ok(plate.p.distanceTo(origin)<10)
  frames(1,{fire:true})
  assert.ok(a.held===null)
  assert.ok(plate.body.isCcdEnabled())
  frames(70,{fire:true})
  assert.equal(events('throw').length,1)
  assert.equal(events('shoot').length,0)
  assert.ok(events('blast').length>0)
  assert.ok(!plate.body.isCcdEnabled())
  frames(1)
  frames(1,{fire:true})
  assert.equal(events('shoot').length,1)
})

test('a lifted tanker leaves traffic and detonates on impact',t=>{
  const {arena:a,frames,events}=setup(t)
  const tank=a.cars.find(c=>c.kind==='tanker' && !c.speed && c.p.z>120)
  const origin=tank.p.clone().add(vec(0,20,0)),dir=vec(0,-1,0)
  assert.ok(a.grab(origin,dir))
  assert.ok(a.held===tank)
  assert.equal(tank.body.isDynamic(),true)
  frames(55,{origin,dir})
  assert.ok(tank.p.y>5)
  assert.ok(a.grab(origin,dir))
  frames(54,{origin,dir})
  assert.ok(tank.wrecked)
  assert.ok(a.score.vehicles>=1)
  assert.ok(events('blast').some(e=>e.size>=17))
  assert.ok(!tank.parts.some(p=>p.mat===MAT.GLOW))
})

test('the cutter ignites a tanker, triggering secondary blasts in nearby traffic',t=>{
  const {arena:a,frames,events}=setup(t)
  const tank=a.cars.find(c=>c.kind==='tanker' && a.cars.filter(other=>
    c!==other && other.p.distanceTo(c.p)<9).length>=2)
  assert.ok(tank)
  const origin=tank.p.clone().add(vec(0,12,0)),dir=vec(0,-1,0)
  frames(1,{origin,dir,weapon:1,fire:true})
  frames(44,{origin,dir})
  assert.ok(tank.wrecked)
  assert.ok(a.score.vehicles>=2)
  assert.equal(events('blast').filter(e=>e.size>15).length,1)
  assert.ok(events('blast').some(e=>e.size<10))
})

test('repeated impacts recycle debris and leave no stale colliders',t=>{
  const {arena:a,frames}=setup(t)
  for(const tower of a.city.towers.slice(0,16)){
    const p=vec(tower.x,tower.top*.5,tower.z+tower.d*.5)
    a.blast(p,10,vec(0,0,-1))
  }
  frames(12)
  assert.ok(a.rubble.size>100 && a.rubble.size<=MAX_RUBBLE)
  for(const o of a.objects) {
    assert.ok(o.collider.isValid())
    assert.ok(Number.isFinite(o.p.x+o.p.y+o.p.z+o.q.w))
  }
  assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
})

test('a missed grab and free-play clock never destroy or score anything',t=>{
  const {arena:a,frames}=setup(t)
  const origin=vec(0,150,0),dir=vec(0,1,0)
  assert.equal(a.grab(origin,dir),false)
  frames(2,{origin,dir})
  assert.ok(a.held===null)
  assert.equal(a.score.total,0)
  assert.equal(a.score.ended,false)
  assert.equal(a.score.left,RUN_TIME)
})

test('score chain expires and Time Attack ends exactly on the real-time limit',()=>{
  const score=new Score('rush')
  for(let i=0;i<26;i++)score.add(100)
  assert.equal(score.multiplier,8)
  score.tick(3.5)
  assert.equal(score.multiplier,1)
  assert.equal(score.peak,8)
  for(let n=0;n<(RUN_TIME-3.5)*60;n++)score.tick(stepSize)
  assert.equal(score.left,0)
  assert.equal(score.ended,true)
  const final=score.total
  score.add(1200)
  assert.equal(score.total,final)
})
