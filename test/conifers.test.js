import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {openModels} from '../src/game/model-file.js'
import {STEM,STEPS,TREES,TWINS,treeMeshes,treeName} from '../src/game/forest-mesh.js'
import {CUT,KINDS,KIND_NAMES,LEVEL,SOOT,SPLINTERS,STATE,VARIANTS,boughParts,breakAt,brokenParts,logParts,stemOf,treeParts} from '../src/game/forest-models.js'
import {drawBox} from '../src/game/software-solids.js'
import {vec} from '../src/game/common.js'
import {Nursery} from '../src/render/nursery.js'
import {stemFile} from '../tools/models/conifers.mjs'

const file=new URL('../src/assets/models/conifers.bin',import.meta.url)
const {shapes,corners,indices}=await openModels(new Uint8Array(readFileSync(file)))
const baked=new Map(shapes.map(shape=>[shape.name,shape]))
const grownNear=()=>[...treeMeshes([2])].filter(Boolean)
const CORNER=16

test('a tree is one part, one metre high, with its foot at the origin',()=>{
  for(const kind of KIND_NAMES)for(const level of Object.values(LEVEL))for(const state of Object.values(STATE))for(let v=0;v<VARIANTS;v++){
    const parts=treeParts(kind,level,state,v),[tree]=parts
    assert.equal(parts.length,1)
    assert.ok(Math.abs(tree.p.y-tree.s.y/2)<1e-9&&tree.s.y===1,kind)
    assert.ok(treeParts(kind,level,state,v)===parts,'the same call gives the same list')
    if(level!==LEVEL.NEAR)assert.ok(baked.has(tree.shape),tree.shape+' is baked')
    else assert.match(tree.shape,/Near$/)
  }
  assert.ok(treeParts('spruce',0,0,0)[0].shape!==treeParts('spruce',0,0,1)[0].shape,'two shapes of a kind')
})
test('what a tree costs at each distance',()=>{
  const triangles=name=>baked.get(name).length/3
  for(const kind of TREES)for(let twin=0;twin<TWINS;twin++){
    assert.ok(triangles(treeName(kind,twin,0))<=125,kind+' far '+triangles(treeName(kind,twin,0)))
    assert.ok(triangles(treeName(kind,twin,1))<=2100,kind+' middle')
  }
  for(const {name,index} of grownNear()){
    const count=index.length/3,least=/Burnt/.test(name)?1500:/dead/.test(name)?2500:15000
    assert.ok(count>=least&&count<=25500,name+' has '+count)
  }
})
// How far from the stem and how high the corners of a mesh reach.
function outline(bytes,used){
  const view=new DataView(bytes.buffer,bytes.byteOffset),far=[],top=[]
  for(const i of used){
    const o=i*CORNER,x=view.getInt16(o,true),y=view.getInt16(o+2,true),z=view.getInt16(o+4,true)
    far.push(Math.hypot(x,z));top.push(y)
  }
  const at=(a,share)=>a.sort((p,q)=>p-q)[Math.floor(share*(a.length-1))]/32767
  return {wide:at(far,.995),high:at(top,.995)}
}
test('a tree keeps its width and height from one distance to the next',()=>{
  const near=new Map(grownNear().map(m=>[m.name,m]))
  for(const kind of TREES)for(let twin=0;twin<TWINS;twin++){
    const [far,middle]=[0,1].map(level=>{
      const shape=baked.get(treeName(kind,twin,level)),o=outline(corners,indices.slice(shape.first,shape.first+shape.length).map(i=>i+shape.at))
      return {wide:o.wide*shape.range,high:o.high*shape.range}
    })
    const m=near.get(treeName(kind,twin,2)),close=outline(m.corners,m.index)
    for(const other of [far,middle]){
      // The corners of the larger pictures are empty, so these reach a little further.
      // A dead tree has no outline but a few single boughs.
      if(kind!=='dead')assert.ok(other.wide/close.wide>.9&&other.wide/close.wide<1.42,`${kind}${twin} width ${other.wide.toFixed(2)} and ${close.wide.toFixed(2)}`)
      assert.ok(Math.abs(other.high-close.high)<.06,`${kind}${twin} height ${other.high.toFixed(2)} and ${close.high.toFixed(2)}`)
    }
  }
})
// As the vertex stage of materials/forest.js reads the opacity.
function kept(alpha,step){
  const code=Math.floor(alpha/4),at=(code%CUT.BELOW-1)/CUT.FINE
  return ((step+.5)/STEPS<at)!==(code%CUT.SAWN<CUT.BELOW)
}
test('a broken tree loses no bough and shows none twice',()=>{
  for(const kind of KIND_NAMES)for(const share of [.03,.2,.41,.66,.93])for(const sawn of [false,true]){
    const {at,stays,falls}=brokenParts(kind,LEVEL.NEAR,STATE.GREEN,1,share,sawn)
    for(let step=0;step<STEM;step++){
      const below=kept(stays[0].coverage,step),above=kept(falls[0].coverage,step)
      assert.ok(below!==above,`${kind} at ${at}: bough ${step}`)
      assert.equal(below,(step+.5)/STEPS<at)
    }
    for(const end of [stays[1],falls[1]])assert.ok(baked.has(end.shape)&&Math.abs(end.p.y-at)<.06,end.shape)
  }
  // In the crown a tree parts between two steps, on the bare stem anywhere.
  assert.equal(breakAt('pine',.77)*STEPS%1,0)
  assert.ok(Math.abs(breakAt('pine',.105)-.105)<.003)
})
test('the numbers in the opacity never look like a charred wreck',()=>{
  for(const [state,amount] of [[0,1],[1,.5],[1,1],[2,1]])for(const cut of [0,.1,.5]){
    const list=cut?Object.values(brokenParts('larch',2,state,0,cut,false,amount)).filter(Array.isArray).map(p=>p[0]):treeParts('larch',2,state,0,amount)
    for(const {coverage} of list){
      assert.ok(coverage<=1||coverage>=4,coverage+' reads as charred, see isCharred()')
      assert.ok(Math.abs(coverage%4/.9-amount)<.07)
    }
  }
})
test('the table of the stems is that of the trees',()=>{
  const text=readFileSync(new URL('../src/game/forest-stems.js',import.meta.url),'utf8')
  assert.ok(text===stemFile(),'run node tools/models/conifers.mjs after a change of how trees grow')
  for(const kind of KIND_NAMES){
    const foot=stemOf(kind,0,.02),tip=stemOf(kind,0,.9)
    assert.ok(foot.r>tip.r&&tip.r>0,kind)
    assert.ok(Math.abs(stemOf(kind,0,1.3/KINDS[kind].tall).r*KINDS[kind].tall-KINDS[kind].trunk)<.045,kind+' is as thick as its card says')
  }
})
test('every loose piece is in the file',()=>{
  const pieces=[...SPLINTERS]
  for(const kind of KIND_NAMES)for(const state of [0,1,2])for(const flag of [false,true]){
    pieces.push(...logParts(kind,state,2,.2,flag).map(p=>p.shape),...boughParts(kind,state,1,flag).map(p=>p.shape))
    const [log]=logParts(kind,state,2,.2,flag)
    assert.ok(log.s.y===2&&log.s.x===.4,'a log is as long and thick as asked for')
  }
  for(const name of pieces)assert.ok(baked.has(name),name)
})
test('near trees grow in small steps while the game runs',()=>{
  const added=[],forgotten=[],geometry={shapes:{},
    addModels({shapes:[shape]}){added.push(shape.name);this.shapes[shape.name]=shape},forget(name){forgotten.push(name)}}
  const nursery=new Nursery(geometry)
  nursery.step(1e9)
  assert.equal(added.length,0,'nothing grows before the middle shapes are there')
  for(const [name,shape] of baked)geometry.shapes[name]=shape
  nursery.sow()
  assert.ok(geometry.shapes.beechTree1Near===baked.get('beechTree1'),'the middle shape stands in')
  nursery.step(0)
  assert.ok(!nursery.done&&added.length===0,'one step is a small one')
  while(!nursery.done)nursery.step(50)
  assert.equal(added.length,TREES.length*TWINS*2-TWINS)
  assert.ok(added.every(name=>/Near$/.test(name)&&forgotten.includes(name)))
  assert.ok(geometry.shapes.beechTree1Near!==baked.get('beechTree1'))
  nursery.step(50)
  assert.equal(added.length,TREES.length*TWINS*2-TWINS,'once')
})
test('without WebGL a tree is a cone, and a burnt one thin and black',()=>{
  const drawn=[],renderer={xyz:vec(),eye:vec(),center:vec(),f:500,axes:[vec(),vec(),vec()],direction:[vec(),vec(),vec()],corners:[],
    project:(v,out)=>out.copy(v),visible:()=>true,round(s,color,mat,shape){drawn.push([shape,s.x,color])}}
  for(const state of [0,2])for(const level of [0,2]){
    const [{s,q,color,mat,param,shape}]=treeParts('spruce',level,state,0,0)
    drawBox(renderer,vec(0,0,40),s.clone().multiplyScalar(20),q,color,mat,param,shape)
  }
  assert.deepEqual(drawn.map(([shape])=>shape),Array(4).fill('cone'))
  assert.ok(drawn[2][1]<drawn[0][1]*.2&&drawn[3][1]===drawn[2][1])
  assert.equal(drawn[2][2],SOOT)
})
