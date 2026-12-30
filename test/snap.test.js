import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,seeded} from '../src/game/common.js'
import {breakTile,pointVelocity} from '../src/game/structure.js'
import {bayFloor,frameOf,liveTiles,makeBlock,refresh} from '../src/game/block.js'
import {partition,snap} from '../src/game/snap.js'
import {makeTower} from '../src/game/district.js'

function leaning(storeys=10,index=12){
  const b=makeTower(0,0,5,5,storeys+2,1,seeded(10),index)
  const layers=b.rows.splice(2),crown=b.crown
  b.crown=[]
  const s=makeBlock(b,layers,crown,b.base+8)
  s.p.set(4,50,-3)
  s.axis.set(.2,0,-1).normalize()
  s.q.setFromAxisAngle(s.axis,.28)
  s.spin=.3
  s.velocity.set(-2,-15,1)
  s.frame=frameOf(s)
  return s
}
const place=(s,tile)=>tile.p.clone().sub(s.center).applyQuaternion(s.q).add(s.p)

// Every bay of a piece must be reachable from any other through the piece.
function connected(b,tiles){
  const left=new Map(tiles.map(t=>[[bayFloor(b,t),t.i,t.j].join(),t])),queue=[tiles[0]]
  left.delete([bayFloor(b,tiles[0]),tiles[0].i,tiles[0].j].join())
  while(queue.length){
    const t=queue.pop(),f=bayFloor(b,t)
    for(const [x,y,z] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){
      const key=[f+y,t.i+x,t.j+z].join(),next=left.get(key)
      if(next){left.delete(key);queue.push(next)}
    }
  }
  return !left.size
}

test('a block parts into a few connected pieces with ragged borders',()=>{
  for(const count of [2,3,5]){
    const s=leaning(),groups=partition(s,count)
    assert.ok(groups.length>1&&groups.length<=count)
    assert.equal(groups.reduce((n,g)=>n+g.length,0),250)
    assert.equal(new Set(groups.flat()).size,250)
    for(const g of groups)assert.ok(g.length>=6&&connected(s.tower,g))
    // No piece is a plain stack of whole floors: a flat cut would be.
    const flat=groups.filter(g=>{
      const floors=new Map()
      for(const t of g)floors.set(bayFloor(s.tower,t),(floors.get(bayFloor(s.tower,t))??0)+1)
      return [...floors.values()].every(n=>n===25)
    })
    assert.equal(flat.length,0)
  }
})

test('a break prefers the storey that is already damaged',()=>{
  const crossing=damaged=>{
    const s=leaning(10,21),row=s.layers[5]
    if(damaged){
      for(const tile of row.tiles)if(tile.i+tile.j&1)breakTile(row,tile)
      refresh(s)
    }
    const groups=partition(s,2),owner=new Map()
    groups.forEach((g,n)=>{for(const t of g)owner.set(t,n)})
    let cut=0
    for(const k of [4,5])for(let n=0;n<25;n++){
      const a=owner.get(s.layers[k].tiles[n]),b=owner.get(s.layers[k+1].tiles[n])
      if(a!==undefined&&b!==undefined&&a!==b)cut++
    }
    return cut
  }
  assert.ok(crossing(true)>=crossing(false))
})

test('snapping moves nothing and neither creates nor loses mass, momentum or roof plant',()=>{
  const s=leaning(),b=s.tower
  const before=new Map(liveTiles(s).map(t=>[t,{p:place(s,t),v:pointVelocity(s,place(s,t))}]))
  const mass=s.materialMass,volume=s.materialVolume,roof=s.crown.length
  const total=list=>list.reduce((v,o)=>v.addScaledVector(pointVelocity(o,place(o,{p:o.com.clone().add(o.center)})),o.materialMass),vec())
  const push=total([s])
  const pieces=snap(s,4,1)
  assert.ok(pieces.length>1)
  let bays=0
  for(const o of pieces)for(const t of liveTiles(o)){
    bays++
    const {p,v}=before.get(t)
    assert.ok(place(o,t).distanceTo(p)<1e-6,'a bay jumped')
    assert.ok(pointVelocity(o,p).distanceTo(v)<3.2,'a bay was thrown')
  }
  assert.equal(bays,before.size)
  assert.ok(Math.abs(pieces.reduce((n,o)=>n+o.materialMass,0)-mass)<1e-6)
  assert.ok(Math.abs(pieces.reduce((n,o)=>n+o.materialVolume,0)-volume)<1e-6)
  assert.ok(total(pieces).distanceTo(push)<mass*.12)
  assert.equal(pieces.reduce((n,o)=>n+o.crown.length,0),roof)
  assert.ok(pieces.every(o=>o.tower===b&&o.parts.length&&o.hulls.length))
})
