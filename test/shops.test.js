import {test} from 'node:test'
import assert from 'node:assert/strict'
import {district} from '../src/game/district.js'
import {MAT as M} from '../src/game/common.js'
import {frontsOf} from '../src/game/close-bays.js'
import '../src/game/close-facades.js'
import {offerCloseUps} from '../src/game/close-ups.js'
import {shopAt} from '../src/game/shop-bays.js'
import {businesses} from '../src/game/labels.js'
import {bakedFile,bakedShapes} from './helpers/models.js'

const towers=district().towers,shapes=bakedShapes()
offerCloseUps(shapes.keys())
const streets=()=>towers.flatMap(b=>b.rows[0].tiles.filter(t=>t.wall).flatMap(tile=>frontsOf(b,b.rows[0],tile).map(front=>({b,tile,...front}))))
const shops=streets().filter(f=>f.parts?.some(a=>a.mat===M.SHOP))

test('shops near the player are baked models with all their pieces',()=>{
  assert.ok(shops.length>300,`only ${shops.length} shops`)
  const used=new Set(shops.flatMap(f=>f.parts.filter(a=>a.mat===M.SHOP||/^shop/.test(a.shape)).map(a=>a.shape)))
  for(const shape of used)assert.ok(shapes.get(shape)?.set==='shops',`${shape} is missing in shops.bin`)
  for(const kind of ['shopFrontA','shopFrontB','shopFrontC','shopWall','shopWallEnd','shopAwning','shopFascia','shopFasciaEnd','shopBladeDisc','shopBladeSquare'])assert.ok(used.has(kind),`no shop has ${kind}`)
  for(let n=0;n<9;n++)assert.ok(used.has('shopGoods'+n)&&used.has('shopRoom'+n),`no window shows goods ${n}`)
  for(const shape of shapes.keys())if(/^shopName/.test(shape))assert.ok(Number(shape.slice(8))<businesses.length)
})
test('a close shop needs no more parts than its flat panel did',()=>{
  const near=shops.reduce((n,f)=>n+f.parts.length,0),far=shops.reduce((n,f)=>n+f.usual.length,0)
  assert.ok(near<=far,`${near} parts instead of ${far}`)
})
test('one shop front costs what it may',()=>{
  const size=a=>shapes.get(a.shape)?.set==='shops'?shapes.get(a.shape).length/3:0
  const cost=shops.map(f=>f.parts.reduce((n,a)=>n+size(a),0)).sort((a,b)=>a-b)
  assert.ok(cost.at(-1)<32000,`the richest shop has ${cost.at(-1)} triangles`)
  assert.ok(cost[cost.length>>1]<21000,`half of them have more than ${cost[cost.length>>1]}`)
  assert.ok(bakedFile('shops').length<700*1024)
})
test('a shop keeps its picture and its paint, and its number stays exact',()=>{
  for(const {parts,b} of shops){
    const pane=parts.find(a=>/^shopWall/.test(a.shape)),shop=shopAt(pane),front=parts.find(a=>/^shopFront/.test(a.shape))
    assert.ok(shop.picture>=0&&shop.picture<9)
    assert.equal(front.color,shop.paint)
    assert.equal(front.param,Math.fround(front.param))
    assert.equal(Math.floor(front.param/64),shop.lot)
    assert.equal(shop.lot,b.index%113)
    assert.ok(!pane.glassEdge&&pane.s.x===5.2,'the wall is painted like the flat panel, over the whole bay')
  }
})
test('what can be broken stays as it is: a hit or open bay shows its usual parts',()=>{
  const {b,tile}=shops[0],row=b.rows[0],pane=tile.parts.find(a=>a.mat>=M.FACADE&&a.mat<M.ROOF),count=tile.parts.length
  const close=()=>frontsOf(b,row,tile).some(f=>f.parts?.some(a=>a.mat===M.SHOP))
  assert.ok(close())
  assert.equal(tile.parts.length,count,'drawing a close-up leaves the tile alone')
  pane.glassEdge=1
  assert.ok(!close())
  delete pane.glassEdge
  assert.ok(close())
})
