import test from 'node:test'
import assert from 'node:assert/strict'
import {spare} from '../src/game/spare.js'
import {Nursery} from '../src/render/nursery.js'

const wait=ms=>{const end=performance.now()+ms;while(performance.now()<end);}
test.afterEach(()=>{spare.left=Infinity})

test('without pictures everybody gets the time that they ask for',()=>{
  const end=spare.open(5)
  assert.ok(end-spare.from>4.99)
  spare.close()
  assert.equal(spare.left,Infinity)
})

test('jobs share one allowance, and the next picture brings a new one',()=>{
  spare.begin()
  const whole=spare.left
  const end=spare.open(whole*.5)
  assert.ok(Math.abs(end-spare.from-whole*.5)<1e-6)
  wait(whole*.6)
  spare.close()
  assert.ok(spare.left<whole*.5)
  // On a busy machine the wait can have taken all of it.
  const rest=Math.max(0,spare.left)
  assert.ok(spare.open(50)-spare.from<=rest+1e-6)
  wait(whole)
  spare.close()
  assert.ok(spare.left<0)
  // Nothing is left: who asks now is told to stop at once.
  assert.equal(spare.open(1),spare.from)
  spare.close()
  spare.begin()
  assert.equal(spare.left,whole)
})

test('the trees wait while something else uses up the time',()=>{
  const nursery=new Nursery({shapes:{},addModels(){},forget(){}})
  nursery.sown=true
  spare.left=0
  nursery.step()
  assert.equal(nursery.steps,null)
  spare.begin()
  nursery.step()
  assert.ok(nursery.steps)
  assert.ok(spare.left<1.6)
})
