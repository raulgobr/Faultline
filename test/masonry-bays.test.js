import test from 'node:test'
import assert from 'node:assert/strict'
import {district} from '../src/game/district.js'
import {BAY,CLOSE_UP,RIGHT_HALF,frontsOf,kindOf} from '../src/game/close-bays.js'
import {clearCloseUps,loaded,offerCloseUps} from '../src/game/close-ups.js'
import {CloseFacades,zoneOf} from '../src/game/close-facades.js'
import {windowRow} from '../src/game/window-holes.js'
import {vec} from '../src/game/common.js'
import {bakedShapes} from './helpers/models.js'

const shapes=[...bakedShapes().values()].filter(s=>s.set==='masonry')
const names=shapes.map(s=>s.name),size=new Map(shapes.map(s=>[s.name,s.length/3]))
const {towers}=district()
const tower=(kind,f=2)=>towers.find(b=>b.rows.length>4&&kindOf(b,f)===kind)
const wall=row=>row.tiles.find(t=>t.wall)

test('bays keep their usual parts until the models are loaded',()=>{
  clearCloseUps()
  for(const kind of ['brick','stone','deco']){
    const b=tower(kind)
    assert.ok(frontsOf(b,b.rows[2],wall(b.rows[2])).every(f=>f.parts===null),kind)
  }
})
test('every bay of masonry uses baked shapes, 3,500 triangles on average, 8,000 at most',()=>{
  offerCloseUps(names)
  let bays=0,all=0
  for(const kind of ['brick','stone','deco'])for(const b of towers.filter(b=>kindOf(b,2)===kind))for(const row of b.rows.slice(1))for(const tile of row.tiles){
    if(!tile.wall)continue
    for(const {parts} of frontsOf(b,row,tile)){
      assert.ok(parts,kind)
      const own=parts.filter(a=>size.has(a.shape)),total=own.reduce((n,a)=>n+size.get(a.shape),0)
      assert.ok(own.length>=3&&total<8000,`${kind} ${total}`)
      bays++
      all+=total
      assert.ok(own.every(a=>a.s.x===BAY||a.shape.startsWith('pier')),'the frame of a bay, or of a column')
      assert.ok(own.filter(a=>a.glassEdge).every(a=>a.glassEdge===CLOSE_UP||a.glassEdge===RIGHT_HALF))
    }
  }
  assert.ok(all/bays<3500,`${Math.round(all/bays)} on average`)
})
test('models have their openings where rooms and shadows have them',()=>{
  const row=kind=>windowRow(tower(kind),2)
  assert.deepEqual([row('brick').pier,row('brick').sill,row('brick').head],[.62,.69,3.46])
  assert.deepEqual([row('stone').pier,row('stone').sill,row('stone').head],[.53,.8,3.12])
  assert.deepEqual([row('deco').pier,row('deco').sill,row('deco').head],[.44,.92,3.2])
})
test('a tower is split only near the player and only with models for it',()=>{
  const b=tower('brick'),eye=vec(b.x,b.base+6,b.z+b.d*.5+8),far=vec(b.x+200,2,b.z)
  assert.ok(zoneOf(b,eye,45))
  assert.equal(zoneOf(b,far,45),null)
  const fronts=new CloseFacades(),entry={b,lod:0,zone:null}
  fronts.begin(eye,2)
  assert.equal(fronts.turn(entry,eye),true)
  assert.ok(entry.next)
  clearCloseUps()
  const bare={b,lod:0,zone:null}
  fronts.begin(eye,2)
  assert.equal(fronts.turn(bare,eye),false)
  assert.equal(bare.next,null)
  assert.equal(loaded.names.size,0)
})
