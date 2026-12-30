import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Faults} from '../src/faults.js'

test('a single bad frame does not end the run and is reported once',()=>{
  const told=[],faults=new Faults(error=>told.push(error.message))
  for(let i=0;i<40;i++)assert.ok(faults.tolerate(Error('no door'),i*1000),'one a second is bearable')
  assert.ok(faults.tolerate(Error('no roof'),41000))
  assert.deepEqual(told,['no door','no roof'])
})

test('an error in every frame ends the run within a quarter of a second',()=>{
  const faults=new Faults(()=>{})
  let frames=0
  while(faults.tolerate(Error('broken'),frames*16.7))frames++
  assert.ok(frames>3&&frames<15,`${frames} frames`)
})

test('a new run starts with a clean record',()=>{
  const told=[],faults=new Faults(error=>told.push(error.message))
  for(let i=0;i<30;i++)faults.tolerate(Error('broken'),i)
  faults.reset()
  assert.ok(faults.tolerate(Error('broken'),31))
  assert.equal(told.length,2)
})
