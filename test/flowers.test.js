import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat,seeded,MAT as M} from '../src/game/common.js'
import {geometry} from '../src/game/geometry.js'
import {planter} from '../src/game/street-furniture.js'
import {StreetProps,petals,shades} from '../src/game/street-props.js'

test('Planters carry blossoms with petals, not lumps, and only close by',()=>{
  const box=planter(seeded(5)),heads=box.detail.filter(a=>a.shape==='blossom')
  assert.ok(heads.length>=12&&!box.parts.some(a=>a.shape==='blossom'))
  assert.equal(new Set(heads.map(a=>a.color)).size<=3,true,'one kind of plant')
  const top=Math.max(...box.parts.map(a=>a.p.y+a.s.y*.5))
  for(const a of heads){
    assert.ok(a.p.y>.7&&a.p.y<top+.12,'among the leaves')
    assert.ok(a.s.x<.14&&a.s.y<.1)
  }
})

test('A blossom is a dome of florets with petals that can be seen from both sides',()=>{
  const mesh=geometry().blossom
  assert.ok(mesh.every(Number.isFinite)&&mesh.length/24<=240)
  const sides=new Map()
  for(let i=0;i<mesh.length;i+=24){
    const [a,b,c]=[0,8,16].map(k=>vec(...mesh.slice(i+k,i+k+3))),n=vec(...mesh.slice(i+3,i+6))
    // Light follows the normal, visibility the order of the corners.
    assert.ok(n.dot(b.clone().sub(a).cross(c.clone().sub(a)).normalize())>.3,'lit from the wrong side')
    const petal=a.add(b).add(c).toArray().map(x=>x.toFixed(3)).join()
    sides.set(petal,[...sides.get(petal)??[],n])
  }
  assert.equal(sides.size,110)
  for(const pair of sides.values())assert.ok(pair.length===2&&pair[0].dot(pair[1])<-.99)
})

test('The flower head for distant streets has the same size and a fifth of the triangles',()=>{
  const {blossom,farBlossom}=geometry()
  assert.ok(farBlossom.every(Number.isFinite)&&farBlossom.length*5<=blossom.length)
  for(const mesh of [blossom,farBlossom])for(const k of [0,1,2]){
    const values=mesh.filter((_,i)=>i%8===k)
    assert.ok(Math.abs(Math.min(...values)+.5)<1e-5&&Math.abs(Math.max(...values)-.5)<1e-5,'fills its box')
  }
  for(let i=0;i<farBlossom.length;i+=24){
    const [a,b,c]=[0,8,16].map(k=>vec(...farBlossom.slice(i+k,i+k+3))),n=vec(...farBlossom.slice(i+3,i+6))
    assert.ok(n.dot(b.sub(a).cross(c.sub(a)).normalize())>.3,'lit from the wrong side')
  }
})

test('A block shows petals in the street at hand only, and as many flowers from afar',()=>{
  const model=planter(seeded(5)),flowers=model.detail.filter(a=>a.shape==='blossom').length
  const props=new StreetProps({objects:[{kind:'planter',p:vec(10,0,10),q:quat(),s:vec(1,1,1),parts:model.parts,streetDetail:model.detail}]})
  const seen=x=>{
    let shown=null
    props.place({put(owner,batch){if(owner===props.blocks[0])shown=Object.fromEntries([...batch.shapes].map(([name,list])=>[name,list.count]))}},vec(x,1.7,20),2)
    return shown
  }
  assert.equal(seen(20).blossom,flowers)
  const far=seen(100)
  assert.ok(!far.blossom&&far.farBlossom===flowers)
  assert.equal(seen(101),null,'a block that stays far is not packed again')
  assert.equal(seen(56+petals[2]+4),null,'nor at the edge on the way back')
  assert.equal(seen(56+petals[2]-4).blossom,flowers)
  assert.equal(seen(56+petals[2]+4),null,'and it keeps its petals for a few steps')
  assert.ok(!seen(200+56).blossom&&model.detail.some(a=>a.shape==='blossom'),'the model itself stays as it is')
})

test('From afar a planter casts the shadow of its box, near by that of its plants too',()=>{
  const model=planter(seeded(5)),plants=model.parts.filter(a=>a.mat===M.GRASS)
  const rounded={...model.parts[0],shape:'trim'},before=model.parts.map(a=>a.shape).join()
  const props=new StreetProps({objects:[{kind:'planter',p:vec(10,0,10),q:quat(),s:vec(1,1,1),parts:[...model.parts,rounded]}]})
  const cast=distance=>{
    let count=null
    props.blocks[0].distance=distance**2
    props.cast({put(owner,batch){count=Object.fromEntries([...batch?.shapes??[]].map(([name,list])=>[name,list.count]))}},260,2)
    return count
  }
  const sum=o=>Object.values(o).reduce((a,b)=>a+b,0)
  const near=cast(20),far=cast(shades[2]+20)
  assert.equal(sum(near),model.parts.length+1)
  assert.ok(plants.length>3&&sum(far)===sum(near)-plants.length)
  assert.ok(near.trim===1&&!far.trim&&far.box===near.box+1,'a plain box stands in for a rounded one')
  assert.equal(sum(cast(400)),0)
  assert.equal(model.parts.map(a=>a.shape).join(),before)
})
