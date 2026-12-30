import test from 'node:test'
import assert from 'node:assert/strict'
import {fixture} from '../audit/realism-075/probes/scenario.mjs'
import {vec} from '../src/game/common.js'

for(const far of [false,true]){
  const where=far?'outside the view':'near the camera'
  test('A miss, a glancing pass and a confirmed casualty stay distinct '+where,()=>{
    const {fire,snapshot,ticks,crowd,a,score}=fixture(far)
    assert.equal(fire(1,.6,1),undefined)
    assert.equal(snapshot().contacts,0)
    assert.equal(fire(1,.105,.35),'leg')
    assert.equal(snapshot().state,'staggered')
    assert.equal(score.injured,1)
    ticks(45)
    assert.equal(snapshot().state,'guarded')
    assert.equal(score.injured,1)
    ticks(45)
    assert.equal(snapshot().state,'escaping')
    assert.equal(score.injured,0)
    assert.ok(a.speed>.1&&a.panic>0)
    assert.equal(score.fatalities.civilian,0)
    assert.equal(crowd.kill(a,vec(0,0,-1)),true)
    assert.equal(crowd.kill(a,vec(0,0,-1)),false)
    assert.equal(score.fatalities.civilian,1)
    assert.equal(score.total,0)
  })
  test('All five tools can leave a survivor '+where,()=>{
    // The saw takes the leading leg, the only one within its reach. The axe
    // comes down along the sleeve.
    for(const [tool,x,y,strong] of [[1,.105,.35,false],[4,.105,.35,true],[5,0,.37,true],[6,-.105,.46,false],[7,.26,.5,true]]){
      const {fire,ticks,snapshot}=fixture(far)
      fire(tool,x,y,tool>=5?1.33:4)
      assert.equal(snapshot().contacts,1)
      assert.equal(snapshot().state,strong?'incapacitated':'staggered')
      ticks(45)
      if(strong)assert.ok(snapshot().speed<.1&&snapshot().moved<.4)
      ticks(405)
      const end=snapshot()
      assert.equal(end.deaths+end.injured+end.points,0)
      assert.ok(end.moved>1)
    }
  })
}
test('An injured walker remains exposed. Assessment changes once, including on removal.',()=>{
  const {fire,a,crowd,score}=fixture()
  fire(4,.105,.35)
  assert.ok(crowd.personRay(vec(0,1.05,24),vec(0,0,-1),7)?.person===a)
  assert.equal(score.injured,1)
  fire(1,0,1.05)
  assert.equal(score.fatalities.civilian,1)
  assert.equal(score.injured,0)
  crowd.remove(0)
  assert.equal(score.injured,0)
  assert.equal(score.total,0)
})
