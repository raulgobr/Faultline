import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {vec} from '../src/game/common.js'
import {ferryBeam,ferryHalf,ferryParts,ferryPlate,ferryShade} from '../src/game/ferry-model.js'
import {crafts,hullBoxes} from '../src/game/fleet-motion.js'
import {closeReach} from '../src/game/render-scene.js'
import {modelList} from '../src/game/model-file.js'

const {shapes}=modelList(new Uint8Array(readFileSync(new URL('../src/assets/models/ferry.bin',import.meta.url)))).list
const known=new Map(shapes.map(s=>[s.name,s])),parts=ferryParts(0x1e3f3c,0)
const triangles=name=>(known.get(name)??known.get(name.replace('+',''))).length/3

test('every piece of the ferry is baked in the size that the game gives it',()=>{
  for(const name of [0,1,2])for(const a of ferryParts(0,name)){
    const made=known.get(a.shape)
    assert.ok(made,a.shape)
    a.s.toArray().forEach((x,k)=>assert.ok(Math.abs(made.size[k]-x)<1e-3,a.shape+' '+made.size))
    const near=known.get(a.shape+'+')
    if(near)assert.deepEqual(near.size,made.size)
  }
})

test('a ferry stays within its budget near and far',()=>{
  const sum=end=>parts.reduce((n,a)=>n+triangles(a.shape+end),0)
  assert.ok(sum('')<10000,'far '+sum(''))
  assert.ok(sum('+')>50000&&sum('+')<125000,'near '+sum('+'))
})

test('whoever steers a ferry sees its close-up',()=>{
  // The camera of pilot-boat.js: 47 m back, 12 m up and 6 m over that.
  const {size,closer}=crafts.ferry
  assert.ok(Math.hypot(47,18)+4<closeReach[2]*closer+size[0]*.5+3)
})

test('the bays fill the same room as the houses did, without gaps',()=>{
  const solid=parts.filter(a=>a.solid&&!a.hull),volume=list=>list.reduce((n,a)=>n+a.s.x*a.s.y*a.s.z,0)
  assert.ok(Math.abs(volume(solid.filter(a=>a.p.y===4))-31*2.8*9.2)<.01)
  assert.ok(Math.abs(volume(solid.filter(a=>a.p.y===6.8))-24*2.5*7.6)<.01)
  assert.equal(hullBoxes(parts).length,3+solid.length)
})

test('a hole lands on the plating of the ferry',()=>{
  for(const x of [-17,-6,0,9,19])for(const side of [-1,1]){
    const at=vec(x,1.2,side*2),n=ferryPlate(at,vec())
    assert.ok(Math.abs(Math.abs(at.z)-ferryBeam(x,1.2))<1e-9&&Math.abs(n.length()-1)<1e-9)
    assert.ok(n.z*side>0&&n.x*x>=0,'normal at '+x)
  }
})

test('a broken ferry keeps one end on each side',()=>{
  for(const side of [-1,1]){
    const left=parts.filter(a=>a.hull).flatMap(a=>ferryHalf(a,2,side))
    assert.deepEqual(left.map(a=>a.shape).sort(),['box','ferryEnd'])
    assert.ok(left.every(a=>a.solid&&(a.p.x-2)*side>0))
    assert.ok(hullBoxes(left).every(b=>b.p.x*side>-3))
  }
  assert.ok(parts.every(a=>ferryShade(a)))
})
