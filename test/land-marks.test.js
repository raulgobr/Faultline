import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {CELLS,SurfaceHistory} from '../src/game/history-map.js'
import {EAST,LANDS,WORLD} from '../src/game/world.js'
import {DataMap} from '../src/render/renderer.js'
import {RenderContext} from '../src/render/gl.js'
import {fakeGL} from './helpers/webgl.js'

const cloud=(x,z)=>({p:vec(x,1,z),v:vec(1,0,1),opacity:.91,size:17,age:1,life:5})

test('every place of the world has a square of the map, and lies well inside of its bank',()=>{
  const map=new SurfaceHistory(),half=map.size/2
  for(let x=WORLD.left;x<=WORLD.right;x+=75)for(let z=WORLD.top;z<=WORLD.bottom;z+=75){
    map.eye.set(x,2,z)
    map.scorch(vec(x,0,z),3,1,0)
    const k=map.indexAt(x,z),bank=map.banks[Math.floor(k/(4*map.size**2))]
    assert.ok(k>=0&&map.data[k]>100,`${x},${z}`)
    // The shaders ignore the last few metres of a bank.
    assert.ok(Math.abs(x-bank.x)<=half-11&&Math.abs(z-bank.z)<=half-11,`${x},${z}`)
  }
  assert.ok(map.banks.length===map.across*map.down)
})

test('an explosion blackens the ground and dust settles on every flat piece, road and causeway',()=>{
  for(const land of LANDS){
    const map=new SurfaceHistory(),x=(land.left+land.right)*.5+3,z=(land.top+land.bottom)*.5+9
    map.scorch(vec(x,0,z),6,1,0)
    map.settle(cloud(x,z))
    const k=map.indexAt(x,z)
    assert.ok(map.data[k]>100&&map.data[k+1]>0,`${land.id} ${map.data[k]} ${map.data[k+1]}`)
  }
})

test('a mark across the line between two banks is whole on both sides',()=>{
  const line=CELLS.size*.5
  for(const [x,z,dx,dz] of [[-634,line,0,1],[634,-line,0,1],[line,600,1,0],[line,-960,1,0],[-line,504,1,0],[56,-3*line,0,1]]){
    const map=new SurfaceHistory()
    map.scorch(vec(x,0,z),14,1,0)
    for(const d of [-7,-3,3,7])assert.ok(map.data[map.indexAt(x+dx*d,z+dz*d)]>90,`${x},${z} at ${d}`)
    assert.ok(map.versions.filter(Boolean).length>1)
  }
})

test('marks far away make room for near ones, never the other way round',()=>{
  const map=new SurfaceHistory(),cell=CELLS.size,seen=[]
  for(let j=-5;j<=3;j++)for(let i=-3;i<=3;i++){
    map.scorch(vec(i*cell,0,j*cell),5,1,0)
    seen.push([i*cell,j*cell])
  }
  const kept=seen.filter(([x,z])=>map.indexAt(x,z)>=0),lost=seen.filter(([x,z])=>map.indexAt(x,z)<0)
  assert.equal(kept.length,map.across*map.down)
  const away=([x,z])=>Math.hypot(x,z)
  assert.ok(Math.max(...kept.map(away))<=Math.min(...lost.map(away)))
  for(const [x,z] of kept)assert.ok(map.data[map.indexAt(x,z)]>100,`${x},${z}`)
  // Powder that was fading on a bank that is gone must not fade on the next one.
  map.settle(cloud(0,0))
  const dusty=map.dust.length
  map.eye.set(3*cell,2,3*cell)
  for(let i=0;i<=3;i++)map.scorch(vec(3*cell,0,i*cell),5,1,0)
  assert.ok(dusty>0&&map.dust.every(k=>map.data[k]>0))
})

test('only the banks that changed go to the graphics card, and a new run starts clean',()=>{
  const gl=fakeGL(),map=new DataMap(new RenderContext(gl),true),sent=()=>gl.calls.texSubImage2D??0
  const first=new SurfaceHistory(),next=new SurfaceHistory()
  const step=history=>{const before=sent();map.writeBanks(history);return sent()-before}
  // The table that tells which bank is where goes with every sending.
  assert.equal(step(first),1)
  first.scorch(vec(-600,0,0),5,1,0)
  assert.equal(step(first),2)
  assert.equal(step(first),1)
  first.scorch(vec(0,0,0),5,1,0)
  first.settle(cloud(EAST.left+60,400))
  assert.equal(step(first),3)
  // Fading powder is a change as well, soot that stays is none.
  for(let i=1;i<4;i++)first.update(i*3,[],{},2)
  assert.equal(step(first),2)
  // Nobody finds an old bank without the table, so only the empty one goes out.
  assert.equal(step(next),1)
  assert.deepEqual([map.texture.width,map.texture.height],[2048,2049])
  assert.deepEqual(gl.errors,[])
})
