import test from 'node:test'
import assert from 'node:assert/strict'
import {SceneBatches} from '../src/game/render-scene.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {furnishStorey} from '../src/game/furnish.js'
import {vec,quat} from '../src/game/common.js'
import {smallArena} from './helpers/scene.js'

// One tower whose storeys open as in indoors.js: announced first, with nothing
// to show, then furnished. Counts how often owners are packed for a picture.
function house(){
  const arena=smallArena({indoors:{storeys:new Set(),draw(){}}}),b=arena.city.towers[0],scene=new SceneBatches()
  const cam={position:vec(28,2,2),quaternion:quat(),fov:70,aspect:16/9},packed={storeys:0,casters:0,towers:0}
  scene.setup(arena)
  const watch=(batch,name,mine)=>{
    const put=batch.put
    batch.put=function(owner,list){if(mine(owner))packed[name]++;return put.call(this,owner,list)}
  }
  watch(scene.world,'storeys',owner=>owner.plan)
  watch(scene.shadowCity,'casters',owner=>owner.plan)
  watch(scene.shadowCity,'towers',owner=>!owner.plan)
  const picture=(n=1)=>{
    packed.storeys=packed.casters=packed.towers=0
    for(let i=0;i<n;i++)scene.update(arena,cam,'high',true,{})
    return Object.values(packed)
  }
  const announce=f=>{
    const s={b,f,plan:floorPlan(b),row:b.rows[f],made:null,shell:[],goods:null,parts:[],lamps:[],version:0}
    arena.indoors.storeys.add(s)
    return s
  }
  const furnish=s=>{s.made=furnishStorey(b,s.f,s.plan);s.goods=[];s.parts=s.made.parts;s.version++}
  picture()
  return {arena,b,scene,picture,announce,furnish}
}

test('an open storey is packed once, and costs nothing in the pictures after that',()=>{
  const {arena,picture,announce,furnish}=house(),s=announce(2)
  assert.deepEqual(picture(3),[0,0,0],'announced, with nothing to show yet')
  furnish(s)
  assert.deepEqual(picture(),[1,1,1],'its furniture, and the sun finds its windows')
  assert.deepEqual(picture(20),[0,0,0])
  furnish(announce(3))
  assert.deepEqual(picture(),[1,1,1],'the next one leaves the first alone')
  arena.indoors.storeys.delete(s)
  assert.deepEqual(picture(),[1,1,1],'closed again, with a shadow in the same picture')
  assert.deepEqual(picture(20),[0,0,0])
})
test('a storey that breaks is packed again with what is left',()=>{
  const {picture,announce,furnish,scene}=house(),s=announce(2)
  furnish(s)
  picture(2)
  const boxes=()=>{const {array,count}=scene.world.shapes.get('box');let n=0;for(let i=0;i<count;i++)if(array[i*16+4])n++;return n}
  const before=boxes()
  s.parts=s.parts.slice(0,s.parts.length>>1)
  s.version++
  assert.deepEqual(picture(2),[1,1,0],'the rest of the tower keeps its shadow')
  assert.ok(boxes()<before-50)
})
test('the shadow of a tower stays whole at its corners while storeys open and close',()=>{
  const {arena,scene,picture,announce,furnish,b}=house()
  // How much of its height the tower blocks along its outermost edge.
  const height=()=>{
    const {array,count}=scene.shadowCity.shapes.get('box'),spans=[]
    for(let i=0;i<count;i++){
      const [x,y,,,sx,sy,sz]=array.subarray(i*16,i*16+7),turned=Math.abs(array[i*16+9])
      if(sy&&Math.abs(b.x-b.w/2+.1-x)<(turned>.5&&turned<.9?sz:sx)/2)spans.push([y-sy/2,y+sy/2])
    }
    let sum=0,top=-Infinity
    for(const [from,to] of spans.sort((a,b)=>a[0]-b[0]))if(to>top){sum+=to-Math.max(from,top);top=to}
    return sum
  }
  picture()
  const closed=height()
  assert.ok(closed>20)
  for(const f of [1,2,3]){
    furnish(announce(f))
    picture()
    assert.ok(Math.abs(height()-closed)<.05,`${height()} of ${closed} m with ${f} open`)
  }
  for(const s of [...arena.indoors.storeys]){
    arena.indoors.storeys.delete(s)
    picture()
    assert.ok(Math.abs(height()-closed)<.05,`${height()} of ${closed} m after closing`)
  }
})
