import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {airportShapes} from '../src/game/areas/airport-mesh.js'
import {STAND_INS,WHOLE,rich,richShapes} from '../src/game/areas/airport-rich.js'
import {MAT as M,part} from '../src/game/common.js'

const file=new URL('../src/assets/models/terminal.bin',import.meta.url),bytes=readFileSync(file)
const {shapes}=JSON.parse(bytes.toString('utf8',8,8+bytes.readUInt32LE(4))),baked=new Map(shapes.map(a=>[a.name,a]))

test('every whole thing of the airport has a baked close-up within its budget',()=>{
  for(const name of WHOLE){
    const model=baked.get(name+'+')
    assert.ok(model,name+' has no close-up, and its boxes vanish up close')
    const triangles=model.length/3
    assert.ok(triangles>200&&triangles<=60000,name+' has '+triangles+' triangles')
  }
  assert.ok(statSync(file).size<=700*1024,'the file is too large')
})
test('every close-up in the file has a plain shape in the airport',()=>{
  const plain=airportShapes()
  for(const name of baked.keys())assert.ok(name.endsWith('+')&&plain[name.slice(0,-1)],name+' has no plain shape')
})
test('the boxes behind a close-up vanish up close and stand far away',()=>{
  const plain=richShapes()
  for(const name of STAND_INS){
    assert.equal(baked.get(name+'+')?.length,0,name)
    assert.ok(plain[name].length>=36*8,name)
  }
  for(const name of WHOLE)assert.equal(plain[name].length,24,name)
})
test('a rich thing keeps the place and size of its parts and what shines',()=>{
  const parts=[part(1,2,3,4,5,6,0xffffff,M.METAL),part(0,1,0,1,1,1,0xffffff,M.GLASS),part(0,1,0,1,1,1,0xffffff,M.GLOW)]
  const made=rich('hallDesk',parts,{y:2})
  assert.equal(made.length,4)
  assert.deepEqual(made.slice(0,3).map(a=>a.shape),['rampBox','box','box'])
  assert.ok(made[0].p===parts[0].p&&made[0].s===parts[0].s)
  assert.deepEqual([made[3].shape,made[3].cosmetic,made[3].p.y,made[3].s.x],['hallDesk',true,2,1])
})
