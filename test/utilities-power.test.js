import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createPower,cellAt,cellsAround} from '../src/game/power.js'
import {PITCH} from '../src/game/common.js'

// The middle of a block of the lattice.
const block=(i,j)=>[(i+.5)*PITCH,(j+.5)*PITCH]
function scene(){
  const events=[],arena={time:0,objects:[],city:{props:[],towers:[],structures:[]},
    emit:(kind,p,size,dir,obj)=>events.push({kind,p,size,obj})}
  const power=arena.power=createPower(arena)
  const run=seconds=>{arena.time+=seconds;power.step(1/60)}
  return {arena,power,events,run,count:kind=>events.filter(e=>e.kind===kind).length}
}

test('every block has power at first, also far outside of the city',()=>{
  const {power}=scene()
  assert.equal(power.cells.length,64*64)
  assert.ok(power.cells.every(c=>c===1))
  assert.ok(power.lit(0,0)&&power.lit(-806,-1140)&&power.lit(806,806)&&power.lit(5000,5000))
})

test('the cell of a place is the one that the shared brief names',()=>{
  for(const [x,z] of [[0,0],[-1,-1],[55.9,56],[-806,-1140],[806,540]])
    assert.equal(cellAt(x,z),(Math.floor(x/56)+32)*64+Math.floor(z/56)+32)
})

test('a cut without a radius takes the block it lies in and nothing else',()=>{
  const {power,events}=scene(),[x,z]=block(1,-2)
  const before=power.revision
  power.cut(x+9,z-14)
  assert.ok(!power.lit(x,z)&&!power.lit(x-20,z+20))
  for(const [dx,dz] of [[PITCH,0],[-PITCH,0],[0,PITCH],[0,-PITCH]])assert.ok(power.lit(x+dx,z+dz))
  assert.ok(power.revision>before)
  assert.deepEqual(events.map(e=>[e.kind,e.size]),[['powerDown',1]])
})

test('a wide cut takes the blocks that it reaches',()=>{
  const [x,z]=block(0,0)
  assert.equal(cellsAround(x,z,30).length,1,'the kerb across the street is 35 m away')
  assert.equal(cellsAround(x,z,40).length,5,'the four neighbours')
  assert.equal(cellsAround(x,z,60).length,9)
})

test('small cuts are patched after four minutes, large ones stay',()=>{
  const {power,run,count}=scene(),[x,z]=block(0,0),[u,v]=block(-3,3)
  power.cut(x,z)
  power.cut(u,v,60)
  run(200)
  assert.ok(!power.lit(x,z)&&!power.lit(u,v))
  run(60)
  assert.ok(power.lit(x,z),'the block is dark for ever')
  assert.equal(count('powerUp'),1)
  run(3600)
  assert.ok(!power.lit(u,v),'nine blocks came back on their own')
})

test('a block with two cuts waits for both of them',()=>{
  const {power,run}=scene(),[x,z]=block(2,2)
  power.cut(x,z,0,100)
  power.cut(x,z,40,200)
  run(120)
  assert.ok(!power.lit(x,z)&&!power.lit(x+PITCH,z))
  run(100)
  assert.ok(power.lit(x,z)&&power.lit(x+PITCH,z))
  assert.equal(power.outages.length,0)
})

test('the same cut again and again is one outage',()=>{
  const {power,count}=scene(),[x,z]=block(2,-1)
  for(let i=0;i<500;i++)power.cut(x,z)
  assert.equal(power.outages.length,1)
  assert.equal(count('powerDown'),1)
  assert.equal(power.restore(),1)
  assert.ok(power.lit(x,z))
})

test('without its power station the city is dark but for a few generators',()=>{
  const {power,run}=scene()
  power.cut(630,-340,Infinity)
  let lit=0,all=0
  for(let i=-4;i<4;i++)for(let j=-4;j<4;j++){all++;if(power.lit(...block(i,j)))lit++}
  assert.ok(lit>0&&lit<all/6,lit+' of '+all+' blocks still have light')
  run(3600)
  assert.ok(!power.cells.every(c=>c===1),'the city came back without its station')
  power.restore()
  assert.ok(power.cells.every(c=>c===1))
})

test('restore ends what touches the place and leaves the rest alone',()=>{
  const {power}=scene(),a=block(0,0),b=block(3,3)
  power.cut(...a)
  const second=power.cut(...b)
  power.restore(...a)
  assert.ok(power.lit(...a)&&!power.lit(...b))
  power.restore(second)
  assert.ok(power.lit(...b))
})

test('a source that is lost takes its blocks with it, once',()=>{
  const {power,count}=scene(),[x,z]=block(1,1)
  const source=power.feed('cabinet',{x,y:.9,z,clone(){return {...this}}},[cellAt(x,z)])
  assert.ok(power.lose(source))
  assert.equal(power.lose(source),null)
  assert.ok(!power.lit(x,z))
  assert.equal(count('transformerBlow'),1)
})
