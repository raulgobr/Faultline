import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/game/physics.js'
import {makeTower} from '../src/game/district.js'
import {breakTile} from '../src/game/structure.js'
import {H,ID,rot,seeded,vec} from '../src/game/common.js'

await Physics.ready()

function setup(t){
  const physics=new Physics()
  t.after(()=>physics.dispose())
  return {physics,b:Object.assign(makeTower(0,0,5,5,20,5,seeded(10),1),{kind:'tower'})}
}
const mesh=(physics,b,kind)=>[...b.shapeCache].filter(([key])=>key.startsWith(kind)).flatMap(([,c])=>physics.features.get(c.handle).mesh)
const numbers=({p,s,q})=>[p.x,p.y,p.z,s.x,s.y,s.z,q.x,q.y,q.z,q.w].join(' ')

// The front of a tower the plain way: the text of six numbers is the column.
function plain(b){
  const columns=new Map(),out=[]
  const finish=run=>{
    const {p,s,q}=run[0].part
    out.push(numbers({p:vec(p.x,p.y+H*(run.length-1)*.5,p.z),s:vec(s.x,H*run.length,s.z),q}))
  }
  for(const row of b.rows.slice(1))for(const tile of row.tiles)if(tile.alive)for(const part of tile.parts)if(!part.cosmetic){
    const {p,s,q}=part
    if(s.y!==H||q.x||q.z||Math.abs(p.y-tile.p.y)>.001){out.push(numbers(part));continue}
    const key=[p.x,p.z,s.x,s.z,q.y,q.w].join('/')
    let run=columns.get(key)
    if(!run||run.at(-1).row.f+1!==row.f){
      if(run)finish(run)
      columns.set(key,run=[])
    }
    run.push({row,part})
  }
  for(const run of columns.values())finish(run)
  return out
}
// The ground floor has doors in another mesh, so the plain way leaves it out.
const upper=(physics,b)=>mesh(physics,b,'facade').filter(d=>(d.run?.[0]??d).row.f>0).map(d=>numbers(d.geometry??d.part))
function damage(b){
  for(const [f,n] of [[4,0],[4,1],[5,7],[5,20],[11,24],[17,3]]){
    const row=b.rows[f]
    breakTile(row,row.tiles[n])
  }
  // A bullet replaces an upright by copies of it with other sizes.
  const split=[]
  for(const [f,n] of [[8,0],[9,0],[13,4]]){
    const tile=b.rows[f].tiles[n]
    tile.parts=tile.parts.flatMap(a=>{
      if(!a.pillar)return [a]
      const half=side=>({...a,p:a.p.clone().add(vec(side*a.s.x*.25)),s:vec(a.s.x*.5,a.s.y,a.s.z)})
      split.push(a)
      return [half(-1),half(1)]
    })
  }
  return split
}

test('The front of a damaged tower has the same boxes in the same order as from text keys',t=>{
  const {physics,b}=setup(t)
  physics.rebuild(b)
  // Runs that begin on the ground floor go on above it. Take them away too.
  for(const tile of b.rows[0].tiles)breakTile(b.rows[0],tile)
  physics.rebuild(b)
  assert.deepEqual(upper(physics,b),plain(b))
  assert.ok(damage(b).length>=3)
  for(const row of b.rows)row.scar=row.tiles.filter(a=>!a.alive).length
  physics.rebuild(b)
  assert.deepEqual(upper(physics,b),plain(b))
})

test('A further mesh looks up only the columns of parts that are new',t=>{
  const {physics,b}=setup(t)
  physics.rebuild(b)
  const known=new Map(b.rows.flatMap(r=>r.tiles).flatMap(a=>a.parts).filter(a=>a.upright).map(a=>[a,a.upright])),columns=b.columns.count
  assert.ok(known.size>500&&columns>20)
  damage(b)
  physics.rebuild(b)
  let kept=0,copies=0
  for(const a of b.rows.flatMap(r=>r.tiles).flatMap(a=>a.parts)){
    if(!a.upright)continue
    // Copies came with the record of the original and got their own.
    assert.ok(a.upright.part===a)
    if(known.has(a)){assert.ok(a.upright===known.get(a));kept++}
    else copies++
  }
  assert.ok(kept>400&&copies>=6)
  assert.ok(b.columns.count>columns&&b.columns.count<=columns+copies)
})

test('Corners of turned and upright boxes lie where the rotation puts them',t=>{
  const {physics,b}=setup(t),rng=seeded(41)
  const near=n=>(rng()-.5)*n
  const items=Array.from({length:40},(_,i)=>({geometry:{p:vec(near(90),near(60),near(90)),s:vec(rng()*4,rng()*9,rng()*2),q:i%4?rot(near(6),near(6),near(6)):ID}}))
  const c=physics.annex(b,items),{vertices}=c.shape
  assert.equal(vertices.length,40*24)
  items.forEach(({geometry:{p,s,q}},i)=>{
    for(let n=0;n<8;n++){
      const corner=vec((n&1?.5:-.5)*s.x,(n&2?.5:-.5)*s.y,(n&4?.5:-.5)*s.z).applyQuaternion(q).add(p).toArray()
      for(let k=0;k<3;k++)assert.ok(vertices[(i*8+n)*3+k]===Math.fround(corner[k]))
    }
  })
})

test('Meshes of any size number the corners of their own boxes',t=>{
  const {physics,b}=setup(t),box={geometry:{p:vec(),s:vec(1,1,1),q:ID}}
  const first=physics.annex(b,[box]),counts=[1,3,700,2]
  for(const count of counts){
    const {indices}=physics.annex(b,Array(count).fill(box)).shape
    assert.equal(indices.length,count*36)
    for(let i=0;i<count;i++){
      const own=indices.subarray(i*36,i*36+36)
      assert.ok(own.every((v,n)=>v===first.shape.indices[n]+i*8))
      assert.equal(new Set(own).size,8)
    }
  }
})
