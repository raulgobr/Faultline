import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import * as marks from '../src/game/history-map.js'
import {DAMS,EAST,LANDS} from '../src/game/world.js'
import {DataMap} from '../src/render/renderer.js'
import {RenderContext} from '../src/render/gl.js'
import {fakeGL} from './helpers/webgl.js'

const {BANKS,SurfaceHistory}=marks
const bankAt=(x,z)=>BANKS.findIndex(b=>x>=b.left&&x<b.right&&z>=b.top&&z<b.bottom)
// Where the shaders look for the marks of a place, see pastAt().
function texel(x,z){
  const n=bankAt(x,z),b=BANKS[n]
  return 4*(Math.floor(x-b.x+256)+512*Math.floor(z-b.z+256))+n*512*512*4
}
const cloud=(x,z)=>({p:vec(x,1,z),v:vec(1,0,1),opacity:.91,size:17,age:1,life:5})

test('every place on land is painted from one bank and lies well inside it',()=>{
  for(const land of LANDS)for(let x=land.left;x<=land.right;x+=5.5)for(let z=land.top;z<=land.bottom;z+=5.5){
    const all=BANKS.filter(b=>x>=b.left&&x<b.right&&z>=b.top&&z<b.bottom)
    assert.equal(all.length,1,`${x},${z}`)
    // The shaders ignore the last few metres of a bank.
    assert.ok(Math.abs(x-all[0].x)<=245&&Math.abs(z-all[0].z)<=245,`${x},${z}`)
  }
})

test('an explosion blackens the ground and dust settles on every land and dam',()=>{
  for(const land of LANDS){
    const map=new SurfaceHistory(),x=(land.left+land.right)*.5+3,z=(land.top+land.bottom)*.5+9
    map.scorch(vec(x,0,z),6,1,0)
    map.settle(cloud(x,z))
    const k=texel(x,z)
    assert.ok(map.data[k]>100&&map.data[k+1]>0,`${land.id??land.left} ${map.data[k]} ${map.data[k+1]}`)
  }
  assert.ok(DAMS.length===3)
})

test('a mark across the line between two banks is whole on both sides',()=>{
  for(const [x,z,dx,dz] of [[-634,181,0,1],[634,-179,0,1],[2,600,1,0],[54,-960,1,0],[-391,504,1,0],[56,-799,0,1]]){
    const map=new SurfaceHistory()
    map.scorch(vec(x,0,z),14,1,0)
    for(const d of [-7,-3,3,7])assert.ok(map.data[texel(x+dx*d,z+dz*d)]>90,`${x},${z} at ${d}`)
    assert.equal(map.versions.filter(Boolean).length,2)
  }
})

test('only the banks that changed go to the graphics card, and a new run starts clean',()=>{
  const gl=fakeGL(),map=new DataMap(new RenderContext(gl),true),sent=()=>gl.calls.texSubImage2D??0
  const first=new SurfaceHistory(),next=new SurfaceHistory()
  const step=history=>{const before=sent();map.writeBanks(history);return sent()-before}
  assert.equal(step(first),0)
  first.scorch(vec(-600,0,0),5,1,0)
  assert.equal(step(first),1)
  assert.equal(step(first),0)
  first.scorch(vec(0,0,0),5,1,0)
  first.settle(cloud(EAST.left+60,400))
  assert.equal(step(first),2)
  // Fading powder is a change as well, soot that stays is none.
  for(let i=1;i<4;i++)first.update(i*3,[],{},2)
  assert.equal(step(first),1)
  assert.equal(step(next),3)
  assert.equal(step(next),0)
  assert.deepEqual([map.texture.width,map.texture.height],[2048,1536])
  assert.deepEqual(gl.errors,[])
})
