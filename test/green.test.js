import test from 'node:test'
import assert from 'node:assert/strict'
import {vec,ID,MAT as M,part,seeded} from '../src/game/common.js'
import {Batch} from '../src/game/batches.js'
import {Meadow,without} from '../src/game/meadow.js'
import {BLADES,CELL,FAR_PLANT,LAYOUT,PLANT,PLANT_REACH,POTTED,SHARE} from '../src/game/greens.js'
import {planter,treeGrate} from '../src/game/street-furniture.js'

// Stands in for the resident lists: what each owner put there last.
class Lists{
  constructor(){this.owners=new Map();this.puts=0}
  put(owner,batch){
    this.puts++
    if(batch)this.owners.set(owner,batch.lists.reduce((sum,list)=>sum+list.count,0));else this.owners.delete(owner)
  }
  get count(){return [...this.owners.values()].reduce((a,b)=>a+b,0)}
}
const lawn=(x,z,w,d)=>part(x,.237,z,w,.04,d,0x70834a,M.GRASS)

test('a lawn under a path keeps the open rest and nothing of the path',()=>{
  const rest=without([{x0:0,x1:4,z0:0,z1:4}],{x0:1,x1:2,z0:-1,z1:9})
  assert.equal(rest.reduce((sum,r)=>sum+(r.x1-r.x0)*(r.z1-r.z0),0),12)
  assert.ok(rest.every(r=>r.x1<=1||r.x0>=2))
})
test('each density of tiles covers a cell once',()=>{
  for(const tiles of LAYOUT){
    assert.equal(tiles.reduce((sum,t)=>sum+t.size**2,0),CELL**2)
    assert.equal(new Set(tiles.map(t=>t.x+','+t.z)).size,tiles.length)
  }
  assert.ok(SHARE[0]>SHARE[1]&&SHARE[1]>SHARE[2])
})
test('grass follows the eye and costs nothing while the eye rests',()=>{
  const meadow=new Meadow({fixed:[lawn(0,0,60,60)],props:[]}),world=new Lists(),draft=new Batch(),eye=vec(0,1.7,0)
  meadow.place(world,eye,2,draft)
  const {puts,count}=world
  assert.ok(count>60&&count<400,'tiles: '+count)
  meadow.place(world,eye.clone(),2,draft)
  assert.equal(world.puts,puts)
  meadow.place(world,vec(500,1.7,0),2,draft)
  assert.equal(world.count,0)
})
test('a hedge brings its rich sections until it is torn out',()=>{
  const parts=[0,1,2].map(i=>part(i-1,.55,0,1,1.1,.72,0x51673e,M.GRASS,ID,'hedgerow',FAR_PLANT))
  const hedge={kind:'hedge',p:vec(0,0,0),q:ID.clone(),s:vec(3,1.1,.7),parts,active:false},still=new Map([[hedge,1]])
  const meadow=new Meadow({fixed:[],props:[hedge]}),world=new Lists(),draft=new Batch(),near=vec(3,1.7,0)
  meadow.place(world,near,2,draft,still)
  assert.equal(world.count,3)
  still.delete(hedge)
  meadow.place(world,near,2,draft,still)
  assert.equal(world.count,0)
})
test('what grows in a flower box is a close-up and never steps aside',()=>{
  const {parts,detail}=planter(seeded(7)),plants=[...parts,...detail].filter(a=>a.mat===M.GRASS)
  assert.ok(plants.length>4)
  assert.ok(plants.every(a=>a.param===POTTED))
})
test('pits and painted beds become real within reach only',()=>{
  const bed={...part(0,.3,8,7.3,.08,1.4,0xb9603a,M.GRASS),param:1},fixed=[...treeGrate(0,.215,0),bed]
  const meadow=new Meadow({fixed,props:[]}),world=new Lists(),draft=new Batch()
  meadow.place(world,vec(2,1.7,4),2,draft)
  assert.equal(world.count,8)
  meadow.place(world,vec(2,1.7,4+PLANT_REACH[2]*3),2,draft)
  assert.equal(world.count,0)
  assert.ok(PLANT!==FAR_PLANT&&BLADES<PLANT)
})
