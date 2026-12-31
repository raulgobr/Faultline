import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setFlagsFromString} from 'node:v8'
import {runInNewContext} from 'node:vm'
import {seeded,vec} from '../src/game/common.js'
import {makeTower} from '../src/game/district.js'
import {weakestJoint} from '../src/game/structure.js'
import {cutRow,forecast,heading} from '../src/game/charges-plan.js'
import {demolition,inner,lay} from './helpers/charges.js'

setFlagsFromString('--expose_gc')
const collect=runInNewContext('gc')

// Sets off charges in a real tower and follows what it does for `seconds`.
function demolish(index,cells,seconds=11){
  const run=demolition(),{arena,charges,live}=run,b=arena.city.towers[index],levels=b.rows.length
  lay(run,b,cells(b))
  const said=heading(charges.plan)
  charges.fire()
  const far=vec()
  live(seconds*60,()=>{
    for(const s of arena.falling)if(s.tower===b){
      const x=s.p.x-b.x,z=s.p.z-b.z
      if(Math.hypot(x,z)>Math.hypot(far.x,far.z))far.set(x,0,z)
    }
  })
  // Where the weight of the rubble lies.
  const pile=vec()
  let mass=0
  for(const {p,mass:m} of arena.rubble)if(Math.hypot(p.x-b.x,p.z-b.z)<120){
    pile.x+=(p.x-b.x)*m
    pile.z+=(p.z-b.z)*m
    mass+=m
  }
  pile.divideScalar(Math.max(mass,.01))
  const lost=levels-b.rows.length,towers=arena.score.counts.tower
  arena.dispose()
  return {said,far,pile,lost,levels,towers}
}

test('two inner columns of the west side drop fifteen storeys to the west',()=>{
  const {said,far,pile,lost,levels}=demolish(0,b=>inner(b).west)
  assert.equal(levels,15)
  assert.equal(said,'west')
  assert.ok(lost>=levels-2,`${lost} storeys lost`)
  assert.ok(far.x<-20&&Math.abs(far.z)<.6*Math.abs(far.x),`the block came down at ${far.x.toFixed(0)},${far.z.toFixed(0)}`)
  assert.ok(pile.x<-15,`rubble at ${pile.x.toFixed(0)},${pile.z.toFixed(0)}`)
})

test('the same two charges on the south side drop it to the south',()=>{
  const {said,far,lost}=demolish(0,b=>inner(b).south)
  assert.equal(said,'south')
  assert.ok(lost>=13&&far.z>20&&Math.abs(far.x)<.6*far.z,`${far.x.toFixed(0)},${far.z.toFixed(0)}`)
})

test('six around the core bring it down where it stood',()=>{
  const {said,pile,far,lost,levels,towers}=demolish(0,b=>[[1,1],[b.nx-2,b.nz-2],[1,b.nz-2],[b.nx-2,1],[2,2],[b.nx-3,b.nz-3]])
  assert.equal(said,'straight down')
  assert.ok(lost>=levels-2)
  assert.ok(Math.hypot(pile.x,pile.z)<8,`rubble at ${pile.x.toFixed(1)},${pile.z.toFixed(1)}`)
  assert.ok(Math.hypot(far.x,far.z)<24,`the block went ${Math.hypot(far.x,far.z).toFixed(0)} m`)
  assert.equal(towers,1,'no other house comes down with it')
})

test('three charges on the glass front leave it standing',()=>{
  const {said,lost}=demolish(0,()=>[[0,1],[0,2],[0,3]],5)
  assert.equal(said,null)
  assert.equal(lost,0)
})

test('the forecast says what the building then does, and touches nothing',()=>{
  const rng=seeded(11)
  let falls=0,stands=0
  for(let k=0;k<160;k++){
    const levels=4+Math.floor(rng()*24),b=makeTower(0,0,5+k%2,5+(k>>1)%2,levels,0,seeded(3),7),f=Math.floor(rng()*Math.min(5,levels))
    const row=b.rows[f],cells=new Set()
    while(cells.size<2+k%5)cells.add(Math.floor(rng()*row.tiles.length))
    const holds=[...cells].map(n=>({row,tile:row.tiles[n]})),before=row.load
    const {joint,share}=forecast(b,holds)
    assert.ok(row.load===before&&row.scar===0&&row.tiles.every(t=>t.alive))
    for(const {tile} of holds)cutRow(b,row,tile)
    const real=weakestJoint(b)
    assert.equal(!!real,!!joint)
    assert.equal(share===1,!!real)
    if(real){falls++;assert.ok(real.dir.dot(joint.dir)>.999)}else stands++
  }
  assert.ok(falls>20&&stands>40,`${falls} fall, ${stands} stand`)
})

test('one more charge never helps the house, and planning beats luck',()=>{
  const rng=seeded(23),b=makeTower(0,0,6,6,15,0,seeded(3),7),row=b.rows[0]
  const holds=cells=>cells.map(n=>({row,tile:row.tiles[n]}))
  let lucky=0
  for(let k=0;k<200;k++){
    const cells=new Set()
    while(cells.size<4)cells.add(Math.floor(rng()*36))
    const list=[...cells],all=forecast(b,holds(list)),fewer=forecast(b,holds(list.slice(1)))
    assert.ok(all.share>=fewer.share-.12&&!(fewer.joint&&!all.joint),`${list}: ${fewer.share.toFixed(2)} and ${all.share.toFixed(2)}`)
    if(fewer.joint)lucky++
  }
  assert.ok(lucky<20,`${lucky} of 200 sets of three`)
  // Laid on the glass first, then on the columns, or the other way round.
  const n=(i,j)=>i*6+j
  for(const cells of [[n(1,1),n(1,4)],[n(0,1),n(0,2),n(1,1),n(1,4)],[n(1,4),n(1,1),n(0,2),n(0,1)]])
    assert.equal(heading(forecast(b,holds(cells))),'west')
})

test('charges and their city leave nothing in memory after a restart',async()=>{
  const left=(()=>{
    const run=demolition(),{arena,charges,live}=run,b=arena.city.towers[0]
    lay(run,b,inner(b).west)
    charges.hint.look({eye:vec(b.x-20,1.7,b.z),dir:vec(1,0,0)})
    charges.fire()
    live(30)
    const refs=Object.entries({arena,charges,tower:b,row:b.rows[0],charge:charges.list[0]}).map(([name,o])=>[name,new WeakRef(o)])
    arena.dispose()
    assert.ok(!charges.arena&&!charges.list.length&&!charges.run)
    return refs
  })()
  for(let i=0;i<5;i++){
    await new Promise(done=>setTimeout(done,10))
    collect()
  }
  assert.deepEqual(left.filter(([,ref])=>ref.deref()!==undefined).map(([name])=>name),[])
})
