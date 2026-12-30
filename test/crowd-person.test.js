import {test} from 'node:test'
import assert from 'node:assert/strict'
import v8 from 'node:v8'
import {Person,sample} from '../src/game/crowd-person.js'

v8.setFlagsFromString('--allow-natives-syntax')
const sameShape=new Function('a','b','return %HaveSameMap(a,b)')

test('PER-01 the first fraction in a field does not change the shape of a person',()=>{
  assert.ok(sample instanceof Person)
  const calm=new Person({now:0}),hurt=new Person({now:0})
  assert.ok(sameShape(calm,hurt))
  // Every one of these holds a plain 0 until the first collapse.
  for(const key of ['heardAt','warnUntil','panic','shaken','tripAt','recover','down','nod','limp','limpUntil',
    'dusted','spotFor','deathAge','deathGroundAge','wait','stall','since','transient']){
    assert.ok(key in calm,key)
    hurt[key]=1.25
    assert.ok(sameShape(calm,hurt),key+' makes the engine compile the crowd again')
  }
})
