import test from 'node:test'
import assert from 'node:assert/strict'
import {CELL,CELLS,cellOf,isKeptFree,placeTrees} from '../src/game/forest-place.js'
import {LANDS} from '../src/game/world.js'
import {STATIONS} from '../src/game/cableway-line.js'
import {TRAILS} from '../src/game/terrain-trails.js'
import {BIOME,FIELDS,TERRACES,TREE_LINE,biomeAt,heightAt} from '../src/game/terrain.js'

const trees=placeTrees()
const all=test=>{for(let i=0;i<trees.count;i++)if(!test(i))return i;return -1}

test('thousands of trees, the same ones every time',()=>{
  assert.ok(trees.count>=8000&&trees.count<=26000,'there are '+trees.count)
  const again=placeTrees()
  assert.equal(again.count,trees.count)
  assert.equal(all(i=>again.x[i]===trees.x[i]&&again.kind[i]===trees.kind[i]&&again.size[i]===trees.size[i]),-1)
})

test('no two trees grow into each other',()=>{
  let least=Infinity,tall=Infinity
  for(let i=0;i<trees.count;i++)for(let j=Math.max(0,i-500);j<i;j++){
    const d=(trees.x[i]-trees.x[j])**2+(trees.z[i]-trees.z[j])**2
    if(d<least)least=d
    if(d<tall&&trees.size[i]>9&&trees.size[j]>9)tall=d
  }
  assert.ok(Math.sqrt(least)>2.5,'two of them stand '+Math.sqrt(least).toFixed(2)+' m apart')
  assert.ok(Math.sqrt(tall)>4.5,'two tall ones '+Math.sqrt(tall).toFixed(2)+' m')
})

test('roads, squares, fields, terraces, water and snow stay free',()=>{
  assert.equal(all(i=>!LANDS.some(a=>trees.x[i]>a.left-8&&trees.x[i]<a.right+8&&trees.z[i]>a.top-8&&trees.z[i]<a.bottom+8)),-1,'on a road')
  assert.equal(all(i=>!FIELDS.some(a=>trees.x[i]>a.left&&trees.x[i]<a.right&&trees.z[i]>a.top&&trees.z[i]<a.bottom)),-1,'in a field')
  assert.equal(all(i=>!TERRACES.some(t=>Math.hypot(trees.x[i]-t.x,trees.z[i]-t.z)<t.r)),-1,'on a terrace')
  assert.equal(all(i=>!isKeptFree(trees.x[i],trees.z[i])),-1)
  assert.equal(all(i=>heightAt(trees.x[i],trees.z[i])>.5&&heightAt(trees.x[i],trees.z[i])<TREE_LINE+40),-1,'in the water or above the tree line')
  // Nobody has to climb over a trunk on a footpath.
  for(const line of TRAILS)for(const [x,z] of line)assert.equal(all(i=>(trees.x[i]-x)**2+(trees.z[i]-z)**2>2.6),-1,'on a path')
  // The cable cars go up from Highmoor over the shoulder.
  for(let n=0;n<STATIONS.length;n++){
    const a=STATIONS[n],b=STATIONS[Math.min(n+1,STATIONS.length-1)]
    assert.equal(all(i=>Math.hypot(trees.x[i]-a.x,trees.z[i]-a.z)>=24),-1,'at the station '+a.name)
    for(let t=0;t<1;t+=.01)assert.equal(all(i=>Math.hypot(trees.x[i]-a.x-(b.x-a.x)*t,trees.z[i]-a.z-(b.z-a.z)*t)>12.9),-1,'under the ropes')
  }
})

test('the woods are full and the meadows in the valleys are not',()=>{
  const count={wood:0,meadow:0},area={wood:0,meadow:0},LOW=40
  for(let i=0;i<trees.count;i++){
    const b=trees.y[i]<LOW?biomeAt(trees.x[i],trees.z[i]):-1
    if(b===BIOME.WOOD)count.wood++
    if(b===BIOME.MEADOW)count.meadow++
  }
  for(let z=-2390;z<-580;z+=40)for(let x=-1490;x<1500;x+=40){
    const b=biomeAt(x,z)
    if(heightAt(x,z)>LOW)continue
    if(b===BIOME.WOOD)area.wood++
    if(b===BIOME.MEADOW)area.meadow++
  }
  const wood=count.wood/area.wood,meadow=count.meadow/area.meadow
  assert.ok(wood>12,'a wood has '+wood.toFixed(1)+' trees in 40 x 40 m')
  assert.ok(meadow>.3&&meadow<wood*.2,'a meadow has '+meadow.toFixed(1))
})

test('the trees of a cell are one run of numbers',()=>{
  assert.equal(trees.first[CELLS],trees.count)
  assert.equal(all(i=>{
    const c=cellOf(trees.x[i],trees.z[i])
    return i>=trees.first[c]&&i<trees.first[c+1]
  }),-1)
  assert.ok(CELL>=8)
})
