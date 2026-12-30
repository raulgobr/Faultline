import {test} from 'node:test'
import assert from 'node:assert/strict'
import {SurfaceHistory} from '../src/game/history-map.js'
import {vec} from '../src/game/common.js'
import {materialCommon} from '../src/render/materials/common.js'
import {materialSource} from '../src/render/materials/index.js'
import {strokes,strokeCount} from '../src/render/materials/road-letters.js'

const cloud=()=>({age:1.6,life:5,opacity:.83,size:34,p:vec(0,2,0),v:vec(4,0,0)})
const powderAt=(map,x)=>map.data[4*(256*512+256+x)+1]
// Share of the ground that a deposit hides, as the weather shader draws it.
const covered=amount=>1-Math.exp(-4.6*amount/255)

test('the dust of a collapse still covers the street a minute later',()=>{
  const map=new SurfaceHistory()
  for(let i=0;i<8;i++)map.settle(cloud(),null)
  assert.ok(covered(powderAt(map,2))>.7)
  for(let time=0;time<=60;time+=.5)map.update(time,[],{},2)
  assert.ok(covered(powderAt(map,2))>.33)
})
test('a slab that lands on the street leaves powder around it, but not behind a wall',()=>{
  const map=new SurfaceHistory()
  const wall={ray(p,d,r){
    const dist=3/d.x
    if(dist>0&&dist<r)return {dist,normal:vec(-1,0,0),obj:{kind:'tower'}}
  }}
  map.fall(vec(0,.4,0),9)
  assert.equal(powderAt(map,2),0)
  map.update(1,[],{physics:wall},2)
  assert.ok(covered(powderAt(map,-2))>.2)
  assert.equal(powderAt(map,6),0)
})
test('a storm of impacts is worked off in small portions',()=>{
  const map=new SurfaceHistory()
  let rays=0
  const physics={ray(){rays++;return null}}
  for(let i=0;i<500;i++)map.fall(vec(i%40,.4,0),4)
  map.update(1,[],{physics},2)
  assert.ok(rays>0&&rays<=60)
  for(let time=1;time<9;time+=.1)map.update(time,[],{physics},2)
  assert.ok(rays<=700)
})
test('old dust costs at most one upload in two seconds',()=>{
  const map=new SurfaceHistory()
  for(let i=0;i<8;i++)map.settle(cloud(),null)
  const before=map.version
  for(let time=0;time<20;time+=1/60)map.update(time,[],{},2)
  assert.ok(map.version>before&&map.version-before<=10)
})
test('no two material files share a constant, a struct or a global',()=>{
  // They all end up in one shader, where only the graphics card would notice.
  const code=(materialCommon+materialSource).replace(/\/\/.*$/gm,'')
  const seen=new Set()
  let depth=0
  for(const line of code.split('\n')){
    const names=depth?[]:[line.match(/^(?:const )?(?:float|int|bool|u?vec[234]|mat[234]) (\w+)(?:\[|=|,|;)/)?.[1],
      line.match(/^struct (\w+)/)?.[1]].filter(Boolean)
    for(const name of names){
      assert.ok(!seen.has(name),name+' is declared twice')
      seen.add(name)
    }
    depth+=line.split('{').length-line.split('}').length
  }
  assert.ok(seen.has('BROKEN_SLAB')&&seen.has('Street')&&seen.has('cleared'))
})
test('each letter of the bus lane fits its cell and has six strokes',()=>{
  assert.equal(strokeCount,42)
  const numbers=[...strokes.matchAll(/-?\d+\.\d+/g)].map(Number)
  assert.equal(numbers.length,strokeCount*4)
  assert.ok(numbers.every(v=>v>=0&&v<=1))
})
