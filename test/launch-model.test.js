import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {steppedHalf} from '../src/game/boat-damage.js'
import {crafts,hullBoxes} from '../src/game/fleet-motion.js'
import {launchParts} from '../src/game/launch-model.js'
import {modelList} from '../src/game/model-file.js'

const {shapes}=modelList(new Uint8Array(readFileSync(new URL('../src/assets/models/ferry.bin',import.meta.url)))).list
const known=new Map(shapes.map(s=>[s.name,s])),parts=launchParts(),pieces=parts.filter(a=>a.shape!=='drum')

test('every piece of the sightseeing boat is baked near and far in the size of its part',()=>{
  assert.ok(parts.length<=15,parts.length+' parts')
  for(const a of pieces)for(const end of ['','+']){
    const made=known.get(a.shape+end)
    assert.ok(made,a.shape+end)
    a.s.toArray().forEach((x,k)=>assert.ok(Math.abs(made.size[k]-x)<1e-3,a.shape+end+' '+made.size))
  }
})

test('a sightseeing boat stays within its budget near and far',()=>{
  const sum=end=>pieces.reduce((n,a)=>n+known.get(a.shape+end).length/3,0)
  assert.ok(sum('')<4000,'far '+sum(''))
  assert.ok(sum('+')>25000&&sum('+')<65000,'near '+sum('+'))
})

test('the sightseeing boat keeps the hull and the cabin that shots and quays know',()=>{
  const hull=parts.filter(a=>a.shape==='drum'),[long,,wide]=crafts.launch.size
  assert.deepEqual(hull.map(a=>[a.shape,...a.s.toArray()]),[['drum',18,1.8,4.7],['drum',18.2,.25,4.9]])
  assert.ok(hull.every(a=>a.hull)&&hull[0].solid&&hull[1].s.x===long&&hull[1].s.z===wide)
  // Both halves of the cabin together, and the wheelhouse on top.
  const rooms=parts.filter(a=>a.solid&&!a.hull),volume=rooms.reduce((n,a)=>n+a.s.x*a.s.y*a.s.z,0)
  assert.equal(rooms.length,3)
  assert.ok(Math.abs(volume-(10.4*1.9*3.9+2.6*1.6*2.5))<.01)
  assert.ok(hullBoxes(parts).length>=rooms.length+2)
})

test('what stops shots in a broken boat stays behind its planking',()=>{
  for(const a of parts.filter(a=>a.clad))for(const side of [-1,1]){
    const boxes=steppedHalf(a,0,side)
    // Half the beam of the drum with twelve sides that the planking follows.
    const beam=x=>Math.min(...[0,1,2].map(k=>{
      const [p,q]=[k,k+1].map(i=>i*Math.PI/6),u=Math.abs(x)*2/a.s.x
      return a.s.z*.5*(Math.sin(p)+(Math.cos(p)-u)*(Math.sin(q)-Math.sin(p))/(Math.cos(p)-Math.cos(q)))
    }))
    assert.ok(boxes.every(b=>b.hull&&b.solid===a.solid&&b.p.x*side>0))
    assert.ok(Math.abs(boxes.reduce((n,b)=>n+b.s.x,0)-a.s.x*.5)<1e-9)
    for(const b of boxes.slice(0,-1))for(const end of [-.5,.5])assert.ok(b.s.z*.5<=beam(b.p.x+end*b.s.x)+1e-9)
    // A later hole still finds the drum.
    for(const b of boxes)assert.ok(Math.abs(b.p.x+b.aside)<1e-9&&b.whole===a.s)
  }
})
