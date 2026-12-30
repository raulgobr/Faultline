import test from 'node:test'
import assert from 'node:assert/strict'
import {FAR,farShore,building} from '../src/game/far-shore.js'
import {roads} from '../src/game/harbor.js'
import {seeded,MAT as M,EDGE} from '../src/game/common.js'
import {inWorld,WATER} from '../src/game/world.js'
import {district} from '../src/game/district.js'
import {SceneBatches} from '../src/game/render-scene.js'

const shores=roads.map((road,k)=>farShore(k,road))
const masses=list=>list.filter(a=>a.mat===M.FAR&&a.param<FAR.BLANK&&a.s.y>6)

test('every shore is a dense, varied city and stays within its instance budget',()=>{
  for(const [k,list] of shores.entries()){
    const walls=masses(list),tops=walls.map(a=>a.p.y+a.s.y*.5)
    assert.ok(walls.length>(k%2?500:1800),'enough buildings')
    assert.ok(list.length<5200,'budget')
    assert.ok(Math.max(...tops)>120&&Math.max(...tops)<340,'towers')
    assert.ok(tops.filter(y=>y<32).length>tops.length*.25,'low houses between them')
    assert.ok(new Set(walls.map(a=>Math.floor(a.param))).size>=5,'ways of building')
    assert.ok(new Set(walls.map(a=>a.color)).size>20,'colours')
  }
})

test('no two lots of a street share their bays, blinds and lamps',()=>{
  const seen=new Map()
  for(const a of masses(shores[2]))seen.set(a.param,(seen.get(a.param)||0)+1)
  // The masses of one tower share a number, so its floors line up.
  assert.ok(Math.max(...seen.values())<12)
  assert.ok(seen.size>900)
})

test('the far shore keeps clear of the playable islands and stands on land',()=>{
  for(const list of shores)for(const a of masses(list)){
    assert.ok(!inWorld(a.p.x,a.p.z)||Math.max(Math.abs(a.p.x),Math.abs(a.p.z))>EDGE+80)
    assert.ok(a.p.y-a.s.y*.5<WATER||a.p.y-a.s.y*.5>=-.61)
    assert.ok([a.p.x,a.p.y,a.p.z,a.s.x,a.s.y,a.s.z].every(Number.isFinite)&&a.s.x>0&&a.s.y>0&&a.s.z>0)
  }
})

test('a shore is the same in every run',()=>{
  const again=farShore(1,roads[1])
  assert.equal(again.length,shores[1].length)
  assert.ok(again.every((a,i)=>a.param===shores[1][i].param&&a.p.equals(shores[1][i].p)))
})

test('buildings keep to their lot and reach the asked height',()=>{
  const rng=seeded(77)
  for(let i=0;i<200;i++){
    const w=12+rng()*30,d=12+rng()*30,h=10+rng()*220
    const parts=building(rng,'downtown',w,h,d).filter(a=>!a.fine)
    const top=Math.max(...parts.map(a=>a.p.y+a.s.y*.5))
    assert.ok(top>h*.98&&top<h+12)
    for(const a of parts)assert.ok(Math.abs(a.p.x)+a.s.x*.5<w*.62&&Math.abs(a.p.z)+a.s.z*.5<d*.62)
  }
})

test('far sectors stay out of the terrain batch, which is never culled',()=>{
  const city=district(),scene=new SceneBatches()
  scene.setup({city:{fixed:city.fixed,towers:[]}})
  assert.ok(scene.far.length>=8&&scene.far.length<=16)
  const size=batch=>[...batch.shapes.values()].reduce((n,l)=>n+l.count,0)
  const count=scene.far.reduce((n,g)=>n+size(g.batch),0)
  assert.equal(count,city.fixed.filter(a=>a.sector!==undefined).length)
  assert.equal(size(scene.terrain),city.fixed.length-count)
})
