import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {LiveGrid,TILE,TileGrid,tile,tileKey} from '../src/game/crowd-grid.js'
import {OUTER_ROADS,WORLD} from '../src/game/world.js'

const everywhere=visit=>{
  for(const {left,right,top,bottom} of [WORLD,...OUTER_ROADS])
    for(let x=left;x<=right;x+=TILE*.5)for(let z=top;z<=bottom;z+=TILE*.5)visit(x,z)
}

test('Every tile of the land and of the roads out of it has a number of its own',()=>{
  const seen=new Map()
  let clashes=0
  everywhere((x,z)=>{
    const place=Math.floor(x/TILE)+'/'+Math.floor(z/TILE),key=tile(x,z)
    if(seen.has(key)&&seen.get(key)!==place)clashes++
    seen.set(key,place)
  })
  assert.equal(clashes,0)
  assert.equal(tile(-805,-1139),tileKey(Math.floor(-805/TILE),Math.floor(-1139/TILE)))
})

test('The flat tables cover all of it, so nobody on land is looked up by hash',()=>{
  const bins=new TileGrid(),live=new LiveGrid()
  let outside=0
  everywhere((x,z)=>{
    const key=tile(x,z),at=LiveGrid.at(key)
    if(!bins.get(key))bins.add(key,{p:{x,z}})
    if(!(at>=0&&at<live.chains.heads.length))outside++
  })
  assert.equal(bins.far.size,0)
  assert.equal(outside,0)
})

test('Two people at opposite ends of the world never share a bin',()=>{
  const live=new LiveGrid(),a={id:1,p:{x:-800,z:-1100}},b={id:2,p:{x:800,z:800}}
  live.enter(tile(a.p.x,a.p.z),a)
  live.enter(tile(b.p.x,b.p.z),b)
  assert.ok(live.get(tile(a.p.x,a.p.z)).length===1&&live.get(tile(a.p.x,a.p.z))[0]===a)
  assert.ok(live.get(tile(b.p.x,b.p.z)).length===1&&live.get(tile(b.p.x,b.p.z))[0]===b)
})

test('No other file computes the number of a tile on its own',()=>{
  const dir=new URL('../src/game/',import.meta.url)
  const culprits=readdirSync(dir).filter(f=>f.endsWith('.js')&&/\*128\+/.test(readFileSync(new URL(f,dir),'utf8')))
  assert.deepEqual(culprits,[])
})
