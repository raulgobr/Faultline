import test from 'node:test'
import assert from 'node:assert/strict'
import {Batch} from '../src/game/batches.js'
import {vec} from '../src/game/common.js'
import {forestEffects} from '../src/game/effects-forest.js'
import {KINDS,brokenParts} from '../src/game/forest-models.js'

// One spruce of twenty metres, and the piece that breaks off it.
function wood({snow=0,black=0,sawn=false}={}){
  const both=value=>[value,value],trees={x:both(4),y:both(10),z:both(-6),size:both(20),kind:both(KINDS.spruce.index),state:both(0)}
  const pieces={count:1,logs:0,variant:both(0),fine:both(snow),cut:both(sawn?512+6:6),black:both(black),from:()=>.03}
  return {trees,pieces,look:i=>pieces.black[i]?2:0,near(x,z,r,each){each(0)}}
}
function scene(){
  const puffs=[]
  return {puffs,opaque:new Batch(64),quality:2,eye:vec(0,12,0),street:()=>10,puff(p,v,size,life,color){puffs.push(color)},dust(){puffs.push('dust')}}
}
const drawn=fx=>{
  fx.opaque=new Batch(64)
  forestEffects.draw(fx,{forest:fx.wood},{eye:fx.eye})
  return fx.opaque.lists.filter(list=>list.count).map(list=>[list.shape,list.count])
}
function run(fx,forest,seconds){
  fx.wood=forest
  for(let t=0;t<seconds;t+=1/60)forestEffects.step(fx,1/60,{forest})
}
test('a stem that breaks throws splinters, and a crown that lands twigs of its kind',()=>{
  const fx=scene(),forest=wood()
  run(fx,forest,.05)
  assert.equal(drawn(fx).length,0,'a wood at rest costs nothing')
  forest.pieces.logs=1
  run(fx,forest,.05)
  assert.ok(drawn(fx).every(([shape])=>/^woodSplinter/.test(shape))&&drawn(fx).length===2)
  const before=drawn(fx).reduce((sum,[,n])=>sum+n,0)
  assert.ok(before>=8)
  forestEffects.cues.treeFall(fx,vec(12,10.5,-6),5,vec(1,0,0))
  run(fx,forest,.05)
  const twigs=drawn(fx).find(([shape])=>shape==='spruceTwigBit')
  assert.ok(twigs?.[1]>=10)
  assert.ok(fx.puffs.includes('dust'))
})
test('it comes to rest on the ground and is gone after a while',()=>{
  const fx=scene(),forest=wood({sawn:true})
  run(fx,forest,.05)
  forest.pieces.logs=1
  forestEffects.cues.treeFall(fx,vec(12,10.5,-6),5,vec(1,0,0))
  run(fx,forest,4)
  const list=fx.opaque=new Batch(64)
  forestEffects.draw(fx,{forest},{eye:fx.eye})
  for(const {array,count} of list.lists)for(let i=0;i<count;i++)assert.ok(array[i*16+1]>=10&&array[i*16+1]<10.4,'on the ground')
  run(fx,forest,16)
  assert.equal(drawn(fx).length,0)
})
test('snow comes off a white tree, soot off a black one',()=>{
  const colours=options=>{
    const fx=scene(),forest=wood(options)
    run(fx,forest,.02)
    forest.pieces.logs=1
    run(fx,forest,.02)
    return fx.puffs.filter(c=>c!=='dust')
  }
  assert.ok(colours({snow:8}).includes(0xe9eef4))
  assert.ok(!colours({snow:0}).includes(0xe9eef4))
  assert.ok(colours({black:1}).every(c=>c===0x2b2826))
})
test('the halves of a torn tree fit the splinters on them',()=>{
  const {at,stays,falls}=brokenParts('birch',2,0,3,.4)
  const [,up]=stays,[,down]=falls
  assert.ok(up.p.y>at&&down.p.y<at,'teeth of both halves reach over the break')
  assert.ok(up.s.x===down.s.x&&up.s.x>0)
  assert.ok(Math.abs(down.q.x)===1&&up.q.x===0,'the upper one points down')
})
