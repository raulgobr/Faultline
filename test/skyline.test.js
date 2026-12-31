import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,rot,placed,seeded,MAT as M,H,EDGE} from '../src/game/common.js'
import {district,makeTower} from '../src/game/district.js'
import {exterior,SceneBatches} from '../src/game/render-scene.js'
import {Batch,facadeParam,partChannel} from '../src/game/geometry.js'
import {BlockMap,MAP,SURFACE} from '../src/render/block-map.js'
import {roads,span,pylons,deck,footing,tower} from '../src/game/harbor.js'

const city=district()
const walls=a=>a.mat>=M.FACADE&&a.mat<M.ROOF
const key=a=>Math.floor(facadeParam(a)/1024)%4096-1
const layout=(key,f)=>(7*Math.floor(key/36)+2*(Math.floor(key/6)%6)+4*(key%6)+5*f)%9

test('R044 the floor of a suite, its furniture and its resident share the same height',async()=>{
  const {Crowd}=await import('../src/game/crowd.js')
  const b=makeTower(-28,28,5,6,9,0,seeded(916),6)
  const {occupants}=new Crowd({city:{towers:[b]},ruins:[],objects:[],cars:[]})
  let desks=0
  for(const [f,floor] of occupants.addresses[0].levels.entries()){
    for(const bay of floor)if(bay.adjacent){
      const neighbor=floor.find(x=>x.p===bay.adjacent.p)
      assert.ok(neighbor&&neighbor.key!==bay.key&&neighbor.glass===bay.glass)
    }
    for(const bay of floor)for(const person of bay.people)if(person.station){
      const pose=occupants.locate(person,bay,0,Infinity,f)
      const floorY=bay.p.y-H*.5+.003*H
      assert.ok(Math.abs(person.station.p.y-floorY)<.002)
      assert.ok(pose.p.distanceTo(person.station.p)<.002)
      assert.ok(person.depth>.7&&person.depth<2)
      desks++
    }
  }
  assert.ok(desks>12)
})
test('R045 all corner panes share an address, adjacent suites vary, and damage survives float32 packing',()=>{
  let corners=0
  for(const b of city.towers)for(const row of b.rows){
    let previous=-1
    for(const tile of row.tiles)if(tile.wall){
      const set=tile.parts.filter(walls)
      if(set.length===2){
        assert.equal(key(set[0]),key(set[1]))
        assert.equal(Math.floor(set[1].suite/4096),1)
        assert.equal(Math.floor(set[0].suite/4096),(tile.i===0)===(tile.j===0)?2:3)
        corners++
      }
      for(const a of set){
        const id=key(a)
        assert.equal(id,b.index*36+tile.i*6+tile.j)
        const n=layout(id,row.f)
        if(tile.i+1<b.nx)assert.notEqual(n,layout(id+6,row.f))
        if(tile.j+1<b.nz)assert.notEqual(n,layout(id+1,row.f))
        assert.notEqual(n,layout(id,row.f+1))
        if(previous!==id){
          const damaged=facadeParam({...a,glassEdge:4})
          assert.equal(Math.fround(damaged),damaged)
          assert.equal(damaged%1024,512+row.f+(b.residential?64:0))
          previous=id
        }
      }
    }
  }
  assert.ok(corners>3000)
})
test('R045 a rotated, unpowered room keeps its furniture index and fractured pane',()=>{
  const a=city.towers.at(-1).rows[2].tiles[0].parts.find(walls)
  const [moved]=placed([a],vec(9,4,-3),rot(.62,1,-.35))
  moved.releasedBay=-953
  moved.glassEdge=3
  const batch=new Batch()
  batch.parts([moved],vec(1,2,4),rot(.41,.19))
  const data=batch.shapes.get('box').array
  assert.equal(Math.floor(data[3]/1024)%4096,key(a)+1)
  assert.equal(Math.floor(data[3]%1024/128),3)
  assert.equal(data[15],-953)
})
test('R049 combined panels on all elevations preserve floor, suite, cornice and mast attachment',()=>{
  let runs=0,mounts=0,tanks=0,tiny=0
  for(const b of city.towers){
    const near=exterior(b,false),far=exterior(b,true)
    for(const parts of [near,far]){
      for(const a of parts)if(walls(a)&&a.s.y>H){
        const step=vec(1,0,0).applyQuaternion(a.q)
        const side=vec(0,0,1).applyQuaternion(a.q)
        const stride=Math.round(6*step.x+step.z)
        const first=key(a),offset=Math.floor(a.param)%64
        const n=Math.round(a.s.x/b.dx)
        for(let i=0;i<n;i++){
          const tile=b.rows[offset].tiles.find(t=>t.parts.some(p=>walls(p)&&
            p.q.angleTo(a.q)<.00001&&key(p)===first+stride*i))
          assert.ok(tile)
          assert.ok(Math.abs((tile.p.x-a.p.x)*side.x+(tile.p.z-a.p.z)*side.z)<3)
        }
        runs++
      }
      if(b.style===4||b.style===1){
        const expected=b.style===4?1.4:.88
        assert.ok(parts.some(a=>a.mat===M.METAL&&a.s.y===.235&&a.s.z===expected))
      }
    }
    for(const a of b.crown){
      if(a.mount||a.pillar){
        assert.ok(near.includes(a)&&far.includes(a))
        if(a.mount)mounts++
        if(a.pillar&&a.shape==='rod')tanks++
      }
      if(a.fadeTrim){
        assert.ok(near.includes(a)&&!far.includes(a))
        assert.equal(partChannel(a),-30002)
        tiny++
      }
    }
  }
  assert.ok(runs>500&&mounts>20&&tanks>10&&tiny>500)
})
test('R050 every approach, footing and pier uses the dimensions of its reflection proxy',()=>{
  const shape=(d,x,y,z,k)=>{
    const p=vec(x,y,-z).applyQuaternion(rot(0,k*Math.PI/2))
    const b=city.bridges.find(o=>o.k===k)
    assert.ok(b.units.some(a=>a.p.distanceToSquared(p)<1e-8&&a.s.x===d[0]&&a.s.y===d[1]&&a.s.z===d[2]))
  }
  for(const [k,x] of roads.entries()){
    if(x===null)continue
    const bridge=city.bridges.find(o=>o.k===k)
    let length=0
    for(const panel of bridge.deck){
      assert.equal(panel.start,EDGE+length)
      assert.ok(panel.s.x===deck[0]&&panel.s.y===deck[1]&&panel.p.y===-.58)
      const p=vec(x,-.58,-panel.start-panel.s.z*.5).applyQuaternion(rot(0,k*Math.PI/2))
      assert.ok(panel.p.distanceToSquared(p)<1e-8)
      length+=panel.s.z
    }
    assert.equal(length,span)
    for(const z of pylons){
      shape(footing,x,-2.1,z,k)
      for(const side of [-1,1])shape(tower,x+8*side,24,z,k)
    }
  }
  assert.equal(city.bridges.length,4)
  assert.ok(roads.every(x=>Math.abs(x)===56))
  // Reflections trace against the block map: same outline, in cells of a metre.
  const map=new BlockMap()
  map.update({city,bridges:city.bridges,revision:1})
  const cell=(x,z)=>2*((Math.floor(z)-MAP.top)*MAP.width+Math.floor(x)-MAP.left)
  const kind=(x,z)=>map.facade[cell(x,z)]>>>24
  for(const {p,pylon} of city.bridges.find(b=>b.k===0).deck)for(const side of [-1,1]){
    assert.equal(kind(p.x+side*(deck[0]*.5-1),p.z),SURFACE.DECK)
    if(!pylon)assert.equal(kind(p.x+side*(deck[0]*.5+1.5),p.z),SURFACE.WATER)
  }
  for(const z of pylons)for(const side of [-1,1]){
    assert.ok(Math.abs(map.levels[0][cell(roads[0]+8*side,-z)]-24-tower[1]*.5)<.01)
  }
})

test('R023/R024 hanging sections observe camera bounds while surviving supports still cast shadows',()=>{
  const scene=new SceneBatches(),eye=vec(0,5,20)
  const b=makeTower(0,0,5,6,9,0,seeded(88),11)
  const {p,q}=b.rows[3].slab
  const part=(x)=>({shape:'box',p:vec(x,0,0),q,s:vec(2,3,2),mat:M.CONCRETE,color:0xbbbbbb})
  const o={p,q,s:vec(12,4,10),parts:[part(-4),part(4)],hulls:[part(-4),part(4)],hanging:{}}
  scene.visible=()=>false
  scene.section(o,eye,2,true)
  assert.equal(scene.moving.shapes.size,0)
  const casters=scene.shadowObjects.shapes.get('box')
  assert.equal(casters.count,2)
  assert.equal(casters.array[0],-4)
  assert.equal(casters.array[16],4)
  scene.visible=()=>true
  scene.section(o,eye,2,false)
  assert.equal(scene.moving.shapes.get('box').count,2)
  scene.moving.reset()
  o.parts=[part(-4)]
  scene.section(o,eye,2,false)
  assert.equal(scene.moving.shapes.get('box').count,1)
})
