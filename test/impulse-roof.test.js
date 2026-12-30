import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {vec,MAT} from '../src/game/common.js'

await Physics.ready()

// Reconstructed from the waterfront roof corners, tank and service-room
// alignment in the player's 1879 × 922 in-game capture.
test('Two Impulse hits through the waterfront tank open the roof and sever the upper storeys',t=>{
  const shots=[]
  const a=new Arena('free',(kind,p)=>{if(kind==='shoot')shots.push(p)})
  t.after(()=>a.dispose())
  const b=a.city.towers.find(b=>b.x===84&&b.z===140)
  const origin=vec(72.36,65.59,110.97)
  const dir=vec(76.61,47.11,134.22).sub(origin).normalize()
  const pick=a.physics.ray(origin,dir,70)
  assert.ok(pick.obj===b&&pick.roof&&pick.part.tankAssembly)
  const top=b.rows.length
  for(let n=0;n<235;n++){
    a.step(stepSize,{origin,dir,weapon:0,fire:n===1||n===92})
    if(n===44){
      assert.ok(!b.crown.some(p=>p.tankAssembly),'Unattached ladder, lid or pipes remained')
      assert.ok(b.rows.slice(-3).every(row=>row.scar>0),'A roof hit left the supporting floors sealed')
      assert.ok([...a.rubble].some(o=>o.roofSpall&&o.originTower===b))
    }
  }
  assert.equal(shots.length,2)
  assert.ok(b.rows.length<top&&b.rows.length>0)
  assert.ok(a.score.counts.tower===1&&a.score.counts.floors>=2)
})

test('An impulse at a metal enclosure releases the damaged panel and opens the deck underneath',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  const b=a.city.towers.find(b=>b.x===84&&b.z===140)
  const air=b.crown.find(p=>p.mat===MAT.LOUVER&&p.s.y>7)
  const dir=vec(0,-1),origin=air.p.clone().add(vec(5.5,23,1))
  const hit=a.physics.ray(origin,dir,45)
  assert.ok(hit?.roof&&hit.obj===b)
  a.trigger(origin,dir,0,true)
  for(let n=0;n<40;n++){
    a.time+=stepSize
    a.advanceShots(stepSize)
  }
  assert.ok(!b.crown.includes(air))
  assert.ok(!hit.tile.alive&&b.rows.at(-2).scar>0)
  assert.ok([...a.rubble].some(o=>o.roofSpall&&o.parts[0].mat===MAT.LOUVER))
})
