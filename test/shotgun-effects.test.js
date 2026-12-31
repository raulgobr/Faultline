import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Shards,STRIDE} from '../src/game/effects-shards.js'
import {buckshot} from '../src/game/effects-shotgun.js'

const HAND=.085                 // metres, the largest piece that pellets break off
// Everything one blow throws up, without the rest of the effects.
function blow(what){
  const shards=new Shards(),puffs=[],flashes=[]
  buckshot({shards,quality:2,time:0,craters:null,puff:(...a)=>puffs.push(a),flash:(...a)=>flashes.push(a)},
    vec(0,1,0),1.8,vec(0,0,1),{pellets:9,share:1,metal:false,brick:false,...what})
  const read=ring=>Array.from({length:ring.count},(_,i)=>({size:ring.array[i*STRIDE+8],red:ring.array[i*STRIDE+12]-ring.array[i*STRIDE+14]}))
  return {stones:read(shards.solid),sparks:read(shards.spark),puffs,flashes}
}

test('pellets break crumbs off a road or a wall, no lumps, and nothing sparks',()=>{
  const {stones,sparks,puffs,flashes}=blow({})
  assert.ok(stones.length>20&&stones.every(a=>a.size<=HAND))
  assert.ok(!sparks.length&&!flashes.length&&puffs.length)
  const few=blow({pellets:1,share:.11})
  assert.ok(few.stones.length<stones.length/4&&Math.max(...few.stones.map(a=>a.size))<.03)
})

test('brick crumbles red, metal gives sparks and no stones',()=>{
  const mean=list=>list.reduce((v,a)=>v+a.red,0)/list.length
  assert.ok(mean(blow({brick:true}).stones)>mean(blow({}).stones)+.1)
  const {stones,sparks,flashes}=blow({metal:true})
  assert.ok(!stones.length&&sparks.length>10&&flashes.length===1)
})
